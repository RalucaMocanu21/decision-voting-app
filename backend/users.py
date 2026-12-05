from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status
)

from pydantic import BaseModel

from datetime import datetime, timedelta

import hashlib
import secrets
import re

from backend.database import get_connection

from backend.auth import (
    hash_password,
    get_current_user
)


router = APIRouter()




class RegisterUser(BaseModel):
    email: str
    password: str


class PasswordResetRequest(BaseModel):
    email: str


class PasswordResetConfirm(BaseModel):
    token: str
    new_password: str


class AddTeamMemberRequest(BaseModel):
    full_name: str
    email: str




def is_valid_password(
    password: str
):

    if len(password) < 8:
        return False

    if not re.search(
        r"[A-Z]",
        password
    ):
        return False

    if not re.search(
        r"[0-9]",
        password
    ):
        return False

    return True




@router.post("/register")
def register(
    data: RegisterUser
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        email = (
            data.email
            .strip()
            .lower()
        )


        

        if not email:

            return {
                "status": "error",
                "message": "Email is required."
            }


       

        if not is_valid_password(
            data.password
        ):

            return {
                "status": "error",
                "message": (
                    "Password must have at least 8 characters, "
                    "one uppercase letter and one number."
                )
            }


  

        cursor.execute(
            """
            SELECT
                users.id,
                users.full_name,
                users.email,
                users.password_hash,
                users.team_id,
                roles.role_name,
                teams.team_name
            FROM users

            JOIN roles
                ON users.role_id = roles.id

            JOIN teams
                ON users.team_id = teams.id

            WHERE LOWER(users.email) = %s
            """,
            (
                email,
            )
        )


        user = cursor.fetchone()


      

        if not user:

            return {
                "status": "error",
                "message": (
                    "No member account was found for this email. "
                    "Please contact your team leader or manager."
                )
            }


        user_id = user[0]
        full_name = user[1]
        user_email = user[2]
        password_hash = user[3]
        team_id = user[4]
        role_name = user[5]
        team_name = user[6]


      

        if role_name != "member":

            return {
                "status": "error",
                "message": (
                    "This account cannot be activated "
                    "through member registration."
                )
            }


      

        if password_hash:

            return {
                "status": "error",
                "message": (
                    "This account has already been activated. "
                    "Please log in instead."
                )
            }


      

        new_password_hash = (
            hash_password(
                data.password
            )
        )


        

        cursor.execute(
            """
            UPDATE users
            SET password_hash = %s
            WHERE id = %s
            AND password_hash IS NULL
            """,
            (
                new_password_hash,
                user_id
            )
        )


        if cursor.rowcount != 1:

            connection.rollback()

            return {
                "status": "error",
                "message": (
                    "Account could not be activated."
                )
            }


        connection.commit()


        return {
            "status": "success",
            "message": (
                "Account activated successfully."
            ),
            "user": {
                "full_name":
                    full_name,

                "email":
                    user_email,

                "team_id":
                    team_id,

                "team_name":
                    team_name
            }
        }


    except Exception as error:

        connection.rollback()

        print(
            "REGISTER ERROR:",
            error
        )


        return {
            "status": "error",
            "message": (
                "Could not activate account."
            )
        }


    finally:

        cursor.close()
        connection.close()




@router.post("/team-members")
def add_team_member(
    data: AddTeamMemberRequest,
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        current_role = (
            current_user["role"]
        )

        current_team_id = (
            current_user["team_id"]
        )


     

        if current_role not in [
            "team_leader",
            "manager",
            "admin"
        ]:

            raise HTTPException(
                status_code=
                    status.HTTP_403_FORBIDDEN,

                detail=(
                    "You do not have permission "
                    "to add team members."
                )
            )


       

        if current_team_id is None:

            raise HTTPException(
                status_code=
                    status.HTTP_403_FORBIDDEN,

                detail=(
                    "Your account is not assigned "
                    "to a team."
                )
            )


        full_name = (
            data.full_name.strip()
        )

        email = (
            data.email
            .strip()
            .lower()
        )


       

        if not full_name:

            return {
                "status": "error",
                "message": (
                    "Full name is required."
                )
            }


      

        if not email:

            return {
                "status": "error",
                "message": (
                    "Email is required."
                )
            }


        if not re.match(
            r"^[^@\s]+@[^@\s]+\.[^@\s]+$",
            email
        ):

            return {
                "status": "error",
                "message": (
                    "Please enter a valid email address."
                )
            }


      

        cursor.execute(
            """
            SELECT id
            FROM users
            WHERE LOWER(email) = %s
            """,
            (
                email,
            )
        )


        existing_user = (
            cursor.fetchone()
        )


        if existing_user:

            return {
                "status": "error",
                "message": (
                    "A user with this email already exists."
                )
            }


    

        cursor.execute(
            """
            SELECT id
            FROM roles
            WHERE role_name = 'member'
            """
        )


        member_role = (
            cursor.fetchone()
        )


        if not member_role:

            return {
                "status": "error",
                "message": (
                    "Member role does not exist."
                )
            }


        member_role_id = (
            member_role[0]
        )


       

        cursor.execute(
            """
            INSERT INTO users (
                full_name,
                email,
                password_hash,
                role_id,
                team_id
            )
            VALUES (
                %s,
                %s,
                NULL,
                %s,
                %s
            )
            RETURNING id
            """,
            (
                full_name,
                email,
                member_role_id,
                current_team_id
            )
        )


        new_member_id = (
            cursor.fetchone()[0]
        )


     

        cursor.execute(
            """
            SELECT team_name
            FROM teams
            WHERE id = %s
            """,
            (
                current_team_id,
            )
        )


        team = cursor.fetchone()


        team_name = (
            team[0]
            if team
            else ""
        )


        connection.commit()


        return {
            "status": "success",

            "message": (
                "Team member added successfully. "
                "The member can now activate the account."
            ),

            "member": {
                "id":
                    new_member_id,

                "full_name":
                    full_name,

                "email":
                    email,

                "role":
                    "member",

                "team_id":
                    current_team_id,

                "team_name":
                    team_name,

                "activation_status":
                    "pending"
            }
        }


    except HTTPException:

        connection.rollback()
        raise


    except Exception as error:

        connection.rollback()

        print(
            "ADD TEAM MEMBER ERROR:",
            error
        )


        return {
            "status": "error",
            "message": (
                "Could not add team member."
            )
        }


    finally:

        cursor.close()
        connection.close()




@router.post(
    "/request-password-reset"
)
def request_password_reset(
    data: PasswordResetRequest
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        email = (
            data.email
            .strip()
            .lower()
        )


        

        if not email:

            return {
                "status": "error",
                "message": (
                    "Email is required."
                )
            }


       

        cursor.execute(
            """
            SELECT
                id,
                password_hash
            FROM users
            WHERE LOWER(email) = %s
            """,
            (
                email,
            )
        )


        user = cursor.fetchone()


       

        if not user:

            return {
                "status": "error",
                "message": (
                    "No account was found for this email."
                )
            }


        user_id = (
            user[0]
        )

        password_hash = (
            user[1]
        )


      

        if not password_hash:

            return {
                "status": "error",
                "message": (
                    "This account has not been activated yet. "
                    "Please activate the account first."
                )
            }


     
       

        cursor.execute(
            """
            UPDATE password_reset_tokens
            SET used = TRUE
            WHERE user_id = %s
            AND used = FALSE
            """,
            (
                user_id,
            )
        )


     

        raw_token = (
            secrets.token_urlsafe(
                32
            )
        )



        token_hash = (
            hashlib.sha256(
                raw_token.encode(
                    "utf-8"
                )
            ).hexdigest()
        )


    

        expires_at = (
            datetime.now()
            + timedelta(
                minutes=15
            )
        )


       

        cursor.execute(
            """
            INSERT INTO password_reset_tokens (
                user_id,
                token_hash,
                expires_at,
                used
            )
            VALUES (
                %s,
                %s,
                %s,
                FALSE
            )
            """,
            (
                user_id,
                token_hash,
                expires_at
            )
        )


        connection.commit()


    

        print()
        print(
            "============================================="
        )

        print(
            "PASSWORD RESET TOKEN"
        )

        print(
            raw_token
        )

        print(
            "Token expires in 15 minutes."
        )

        print(
            "============================================="
        )

        print()


        return {
            "status": "success",

            "message": (
                "Password reset token generated successfully. "
                "For local testing, check the backend terminal."
            )
        }


    except Exception as error:

        connection.rollback()

        print(
            "REQUEST PASSWORD RESET ERROR:",
            error
        )


        return {
            "status": "error",
            "message": (
                "Could not create password reset request."
            )
        }


    finally:

        cursor.close()
        connection.close()




@router.post(
    "/confirm-password-reset"
)
def confirm_password_reset(
    data: PasswordResetConfirm
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

       

        if not is_valid_password(
            data.new_password
        ):

            return {
                "status": "error",
                "message": (
                    "Password must have at least 8 characters, "
                    "one uppercase letter and one number."
                )
            }


       

        raw_token = (
            data.token.strip()
        )


        if not raw_token:

            return {
                "status": "error",
                "message": (
                    "Reset token is required."
                )
            }


     

        token_hash = (
            hashlib.sha256(
                raw_token.encode(
                    "utf-8"
                )
            ).hexdigest()
        )


       

        cursor.execute(
            """
            SELECT
                password_reset_tokens.id,
                password_reset_tokens.user_id,
                password_reset_tokens.expires_at,
                password_reset_tokens.used,
                users.password_hash
            FROM password_reset_tokens

            JOIN users
                ON password_reset_tokens.user_id =
                   users.id

            WHERE password_reset_tokens.token_hash = %s
            """,
            (
                token_hash,
            )
        )


        reset_token = (
            cursor.fetchone()
        )


     

        if not reset_token:

            return {
                "status": "error",
                "message": (
                    "Invalid reset token."
                )
            }


        token_id = (
            reset_token[0]
        )

        user_id = (
            reset_token[1]
        )

        expires_at = (
            reset_token[2]
        )

        used = (
            reset_token[3]
        )

        current_password_hash = (
            reset_token[4]
        )


       

        if not current_password_hash:

            return {
                "status": "error",
                "message": (
                    "This member account has not been "
                    "activated yet."
                )
            }


      

        if used:

            return {
                "status": "error",
                "message": (
                    "This reset token has already been used."
                )
            }


       

        if (
            datetime.now()
            > expires_at
        ):

            cursor.execute(
                """
                UPDATE password_reset_tokens
                SET used = TRUE
                WHERE id = %s
                """,
                (
                    token_id,
                )
            )


            connection.commit()


            return {
                "status": "error",
                "message": (
                    "Reset token has expired. "
                    "Please request a new one."
                )
            }


      

        new_password_hash = (
            hash_password(
                data.new_password
            )
        )



        cursor.execute(
            """
            UPDATE users
            SET password_hash = %s
            WHERE id = %s
            """,
            (
                new_password_hash,
                user_id
            )
        )


       

        cursor.execute(
            """
            UPDATE password_reset_tokens
            SET used = TRUE
            WHERE user_id = %s
            """,
            (
                user_id,
            )
        )


        connection.commit()


        return {
            "status": "success",

            "message": (
                "Password updated successfully. "
                "You can now log in using your new password."
            )
        }


    except Exception as error:

        connection.rollback()

        print(
            "CONFIRM PASSWORD RESET ERROR:",
            error
        )


        return {
            "status": "error",
            "message": (
                "Could not reset password."
            )
        }


    finally:

        cursor.close()
        connection.close()




@router.get(
    "/teams/members-count"
)
def get_team_members_count(
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        team_id = (
            current_user.get(
                "team_id"
            )
        )


        

        if team_id is None:

            raise HTTPException(
                status_code=
                    status.HTTP_403_FORBIDDEN,

                detail=(
                    "Your account is not assigned "
                    "to a team."
                )
            )




        cursor.execute(
            """
            SELECT COUNT(*)
            FROM users
            WHERE team_id = %s
            AND password_hash IS NOT NULL
            """,
            (
                team_id,
            )
        )


        total_members = (
            cursor.fetchone()[0]
        )


        return {
            "status":
                "success",

            "team_id":
                team_id,

            "total_members":
                total_members
        }


    except HTTPException:

        raise


    except Exception as error:

        print(
            "MEMBERS COUNT ERROR:",
            error
        )


        return {
            "status":
                "error",

            "total_members":
                0
        }


    finally:

        cursor.close()
        connection.close()
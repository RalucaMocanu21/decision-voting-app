from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status
)

from pydantic import BaseModel

from backend.database import get_connection
from backend.auth import get_current_user


router = APIRouter()




class SuggestionCreate(BaseModel):
    title: str
    message: str


class SuggestionStatusUpdate(BaseModel):
    status: str




def can_manage_suggestions(
    role_name: str
):

    return role_name in [
        "team_leader",
        "manager",
        "admin"
    ]


def require_team(
    current_user: dict
):

    team_id = current_user.get(
        "team_id"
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


    return team_id


def get_team_suggestion(
    cursor,
    suggestion_id: int,
    team_id: int
):

    cursor.execute(
        """
        SELECT
            ps.id,
            ps.title,
            ps.message,
            ps.status,
            ps.team_id,
            ps.sender_id,
            u.full_name,
            ps.created_at
        FROM proposal_suggestions ps

        JOIN users u
            ON ps.sender_id = u.id

        WHERE ps.id = %s
        AND ps.team_id = %s
        """,
        (
            suggestion_id,
            team_id
        )
    )


    return cursor.fetchone()


def create_notification(
    cursor,
    user_id: int,
    title: str,
    message: str,
    notification_type: str,
    related_id: int
):

    cursor.execute(
        """
        INSERT INTO notifications (
            user_id,
            title,
            message,
            notification_type,
            related_id
        )
        VALUES (
            %s,
            %s,
            %s,
            %s,
            %s
        )
        """,
        (
            user_id,
            title,
            message,
            notification_type,
            related_id
        )
    )




@router.post(
    "/suggestions"
)
def create_suggestion(
    data: SuggestionCreate,
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()


    try:

        user_id = current_user["id"]

        role_name = current_user["role"]

        team_id = require_team(
            current_user
        )


    

        if role_name != "member":

            raise HTTPException(
                status_code=
                    status.HTTP_403_FORBIDDEN,

                detail=(
                    "Only team members can submit "
                    "proposal suggestions."
                )
            )


   

        title = (
            data.title.strip()
        )


        message = (
            data.message.strip()
        )


        if not title:

            return {
                "status": "error",
                "message":
                    "Suggestion title is required."
            }


        if not message:

            return {
                "status": "error",
                "message":
                    "Suggestion message is required."
            }



        cursor.execute(
            """
            INSERT INTO proposal_suggestions (
                sender_id,
                team_id,
                title,
                message,
                status
            )
            VALUES (
                %s,
                %s,
                %s,
                %s,
                'pending'
            )
            RETURNING id
            """,
            (
                user_id,
                team_id,
                title,
                message
            )
        )


        suggestion_id = (
            cursor.fetchone()[0]
        )


      

        cursor.execute(
            """
            SELECT
                users.id
            FROM users

            JOIN roles
                ON users.role_id = roles.id

            WHERE users.team_id = %s

            AND roles.role_name IN (
                'team_leader',
                'manager'
            )
            """,
            (
                team_id,
            )
        )


        receivers = (
            cursor.fetchall()
        )


        

        for receiver in receivers:

            receiver_id = (
                receiver[0]
            )


            create_notification(
                cursor=cursor,

                user_id=receiver_id,

                title=(
                    "New Proposal Suggestion"
                ),

                message=(
                    f'A new suggestion was submitted: '
                    f'{title}'
                ),

                notification_type=
                    "suggestion",

                related_id=
                    suggestion_id
            )


        connection.commit()


        return {
            "status": "success",

            "message":
                "Suggestion submitted successfully.",

            "suggestion_id":
                suggestion_id
        }


    except HTTPException:

        connection.rollback()
        raise


    except Exception as error:

        connection.rollback()


        print(
            "CREATE SUGGESTION ERROR:",
            error
        )


        return {
            "status": "error",
            "message":
                "Could not submit suggestion."
        }


    finally:

        cursor.close()
        connection.close()




@router.get(
    "/suggestions"
)
def get_suggestions(
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()


    try:

        user_id = current_user["id"]

        role_name = current_user["role"]

        team_id = require_team(
            current_user
        )


   

        if role_name == "member":

            cursor.execute(
                """
                SELECT
                    ps.id,
                    ps.title,
                    ps.message,
                    ps.status,
                    ps.created_at,
                    ps.sender_id,
                    u.full_name
                FROM proposal_suggestions ps

                JOIN users u
                    ON ps.sender_id = u.id

                WHERE ps.team_id = %s
                AND ps.sender_id = %s

                ORDER BY
                    ps.created_at DESC
                """,
                (
                    team_id,
                    user_id
                )
            )


      

        elif can_manage_suggestions(
            role_name
        ):

            cursor.execute(
                """
                SELECT
                    ps.id,
                    ps.title,
                    ps.message,
                    ps.status,
                    ps.created_at,
                    ps.sender_id,
                    u.full_name
                FROM proposal_suggestions ps

                JOIN users u
                    ON ps.sender_id = u.id

                WHERE ps.team_id = %s

                ORDER BY
                    ps.created_at DESC
                """,
                (
                    team_id,
                )
            )


        else:

            raise HTTPException(
                status_code=
                    status.HTTP_403_FORBIDDEN,

                detail=(
                    "You do not have permission "
                    "to access suggestions."
                )
            )


        rows = cursor.fetchall()


        suggestions = []


        for row in rows:

            suggestions.append(
                {
                    "id":
                        row[0],

                    "title":
                        row[1],

                    "message":
                        row[2],

                    "status":
                        row[3],

                    "created_at":
                        row[4],

                    "sender_id":
                        row[5],

                    "sender_name":
                        row[6]
                }
            )


        return {
            "status": "success",

            "message":
                "Suggestions loaded successfully.",

            "suggestions":
                suggestions
        }


    except HTTPException:

        raise


    except Exception as error:

        print(
            "GET SUGGESTIONS ERROR:",
            error
        )


        return {
            "status": "error",

            "message":
                "Could not load suggestions.",

            "suggestions": []
        }


    finally:

        cursor.close()
        connection.close()




@router.get(
    "/suggestions/{suggestion_id}"
)
def get_suggestion(
    suggestion_id: int,
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()


    try:

        user_id = current_user["id"]

        role_name = current_user["role"]

        team_id = require_team(
            current_user
        )


        suggestion = (
            get_team_suggestion(
                cursor,
                suggestion_id,
                team_id
            )
        )


        if not suggestion:

            raise HTTPException(
                status_code=
                    status.HTTP_404_NOT_FOUND,

                detail=(
                    "Suggestion not found or it does "
                    "not belong to your team."
                )
            )


        sender_id = (
            suggestion[5]
        )


       

        if (
            role_name == "member"
            and
            sender_id != user_id
        ):

            raise HTTPException(
                status_code=
                    status.HTTP_403_FORBIDDEN,

                detail=(
                    "You can only access your "
                    "own suggestions."
                )
            )



        if (
            role_name != "member"
            and
            not can_manage_suggestions(
                role_name
            )
        ):

            raise HTTPException(
                status_code=
                    status.HTTP_403_FORBIDDEN,

                detail=(
                    "You do not have permission "
                    "to access this suggestion."
                )
            )


        return {
            "status": "success",

            "message":
                "Suggestion loaded successfully.",

            "suggestion": {

                "id":
                    suggestion[0],

                "title":
                    suggestion[1],

                "message":
                    suggestion[2],

                "status":
                    suggestion[3],

                "team_id":
                    suggestion[4],

                "sender_id":
                    suggestion[5],

                "sender_name":
                    suggestion[6],

                "created_at":
                    suggestion[7]
            }
        }


    except HTTPException:

        raise


    except Exception as error:

        print(
            "GET SUGGESTION ERROR:",
            error
        )


        return {
            "status": "error",
            "message":
                "Could not load suggestion."
        }


    finally:

        cursor.close()
        connection.close()




@router.put(
    "/suggestions/{suggestion_id}/status"
)
def update_suggestion_status(
    suggestion_id: int,
    data: SuggestionStatusUpdate,
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()


    try:

        role_name = current_user["role"]

        team_id = require_team(
            current_user
        )


      

        if not can_manage_suggestions(
            role_name
        ):

            raise HTTPException(
                status_code=
                    status.HTTP_403_FORBIDDEN,

                detail=(
                    "You do not have permission "
                    "to manage suggestions."
                )
            )


       

        new_status = (
            data.status
            .strip()
            .lower()
        )


        if new_status not in [
            "accepted",
            "rejected"
        ]:

            return {
                "status": "error",
                "message":
                    "Invalid suggestion status."
            }


      

        suggestion = (
            get_team_suggestion(
                cursor,
                suggestion_id,
                team_id
            )
        )


        if not suggestion:

            raise HTTPException(
                status_code=
                    status.HTTP_404_NOT_FOUND,

                detail=(
                    "Suggestion not found or it does "
                    "not belong to your team."
                )
            )


        current_status = (
            suggestion[3]
        )

        sender_id = (
            suggestion[5]
        )

        suggestion_title = (
            suggestion[1]
        )


      
        if (
            current_status ==
            "converted"
        ):

            return {
                "status": "error",

                "message": (
                    "A converted suggestion cannot "
                    "be accepted or rejected again."
                )
            }


      

        if (
            current_status ==
            new_status
        ):

            return {
                "status": "error",

                "message": (
                    f"Suggestion is already "
                    f"{new_status}."
                )
            }


       

        cursor.execute(
            """
            UPDATE proposal_suggestions
            SET status = %s
            WHERE id = %s
            AND team_id = %s
            """,
            (
                new_status,
                suggestion_id,
                team_id
            )
        )


     

        notification_title = (
            "Suggestion Accepted"
            if new_status ==
                "accepted"
            else
            "Suggestion Rejected"
        )


        notification_message = (
            f'Your suggestion '
            f'"{suggestion_title}" '
            f'was {new_status}.'
        )


        create_notification(
            cursor=cursor,

            user_id=
                sender_id,

            title=
                notification_title,

            message=
                notification_message,

            notification_type=
                "suggestion",

            related_id=
                suggestion_id
        )


        connection.commit()


        return {
            "status": "success",

            "message": (
                f"Suggestion marked as "
                f"{new_status}."
            )
        }


    except HTTPException:

        connection.rollback()
        raise


    except Exception as error:

        connection.rollback()


        print(
            "UPDATE SUGGESTION ERROR:",
            error
        )


        return {
            "status": "error",
            "message":
                "Could not update suggestion."
        }


    finally:

        cursor.close()
        connection.close()




@router.put(
    "/suggestions/{suggestion_id}/converted"
)
def mark_suggestion_converted(
    suggestion_id: int,
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()


    try:

        role_name = current_user["role"]

        team_id = require_team(
            current_user
        )


      

        if not can_manage_suggestions(
            role_name
        ):

            raise HTTPException(
                status_code=
                    status.HTTP_403_FORBIDDEN,

                detail=(
                    "You do not have permission "
                    "to convert suggestions."
                )
            )


     

        suggestion = (
            get_team_suggestion(
                cursor,
                suggestion_id,
                team_id
            )
        )


        if not suggestion:

            raise HTTPException(
                status_code=
                    status.HTTP_404_NOT_FOUND,

                detail=(
                    "Suggestion not found or it does "
                    "not belong to your team."
                )
            )


        current_status = (
            suggestion[3]
        )

        sender_id = (
            suggestion[5]
        )

        suggestion_title = (
            suggestion[1]
        )


     

        if (
            current_status !=
            "accepted"
        ):

            return {
                "status": "error",

                "message": (
                    "Only accepted suggestions "
                    "can be converted to proposals."
                )
            }


   

        cursor.execute(
            """
            UPDATE proposal_suggestions
            SET status = 'converted'
            WHERE id = %s
            AND team_id = %s
            """,
            (
                suggestion_id,
                team_id
            )
        )



        create_notification(
            cursor=cursor,

            user_id=
                sender_id,

            title=
                "Suggestion Converted",

            message=(
                f'Your suggestion '
                f'"{suggestion_title}" '
                f'was converted into a '
                f'voting proposal.'
            ),

            notification_type=
                "suggestion",

            related_id=
                suggestion_id
        )


        connection.commit()


        return {
            "status": "success",

            "message":
                "Suggestion converted to proposal."
        }


    except HTTPException:

        connection.rollback()
        raise


    except Exception as error:

        connection.rollback()


        print(
            "CONVERT SUGGESTION ERROR:",
            error
        )


        return {
            "status": "error",

            "message":
                "Could not convert suggestion."
        }


    finally:

        cursor.close()
        connection.close()
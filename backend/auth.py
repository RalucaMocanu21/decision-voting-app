from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
import jwt

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status
)

from fastapi.security import (
    HTTPAuthorizationCredentials,
    HTTPBearer
)

from jwt.exceptions import (
    ExpiredSignatureError,
    InvalidTokenError
)

from pydantic import BaseModel

from backend.database import get_connection


router = APIRouter()





SECRET_KEY = " "

ALGORITHM = "HS256"

ACCESS_TOKEN_EXPIRE_MINUTES = 60





security = HTTPBearer(
    auto_error=False
)





class LoginRequest(BaseModel):
    email: str
    password: str





def hash_password(
    password: str
):

    password_bytes = password.encode(
        "utf-8"
    )

    salt = bcrypt.gensalt()

    hashed_password = bcrypt.hashpw(
        password_bytes,
        salt
    )

    return hashed_password.decode(
        "utf-8"
    )


def verify_password(
    password: str,
    hashed_password: str
):

    try:

        password_bytes = password.encode(
            "utf-8"
        )

        hashed_password_bytes = (
            hashed_password.encode(
                "utf-8"
            )
        )

        return bcrypt.checkpw(
            password_bytes,
            hashed_password_bytes
        )

    except Exception:

        return False






def create_access_token(
    user_id: int,
    role: str,
    team_id: Optional[int]
):

    expiration = (
        datetime.now(
            timezone.utc
        )
        + timedelta(
            minutes=ACCESS_TOKEN_EXPIRE_MINUTES
        )
    )

    payload = {
        "sub": str(user_id),
        "role": role,
        "team_id": team_id,
        "exp": expiration
    }

    token = jwt.encode(
        payload,
        SECRET_KEY,
        algorithm=ALGORITHM
    )

    return token





def decode_access_token(
    token: str
):

    try:

        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[
                ALGORITHM
            ]
        )

        return payload

    except ExpiredSignatureError:

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Access token has expired.",
            headers={
                "WWW-Authenticate": "Bearer"
            }
        )

    except InvalidTokenError:

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid access token.",
            headers={
                "WWW-Authenticate": "Bearer"
            }
        )






def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(
        security
    )
):

    if credentials is None:

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={
                "WWW-Authenticate": "Bearer"
            }
        )


    token = credentials.credentials


    payload = decode_access_token(
        token
    )


    user_id = payload.get(
        "sub"
    )


    if not user_id:

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials.",
            headers={
                "WWW-Authenticate": "Bearer"
            }
        )


    try:

        user_id = int(
            user_id
        )

    except ValueError:

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user identifier."
        )


    connection = get_connection()

    cursor = connection.cursor()


    try:

        cursor.execute(
            """
            SELECT
                users.id,
                users.full_name,
                users.email,
                users.team_id,
                roles.role_name
            FROM users
            JOIN roles
                ON users.role_id = roles.id
            WHERE users.id = %s
            """,
            (
                user_id,
            )
        )


        user = cursor.fetchone()


        if not user:

            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User no longer exists."
            )


        return {
            "id": user[0],
            "full_name": user[1],
            "email": user[2],
            "team_id": user[3],
            "role": user[4]
        }


    finally:

        cursor.close()
        connection.close()






def require_manager_role(
    current_user: dict = Depends(
        get_current_user
    )
):

    allowed_roles = [
        "team_leader",
        "manager",
        "admin"
    ]


    if (
        current_user["role"]
        not in allowed_roles
    ):

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to perform this action."
        )


    return current_user





@router.post("/login")
def login(
    data: LoginRequest
):

    connection = get_connection()

    cursor = connection.cursor()


    try:

        email = (
            data.email
            .strip()
            .lower()
        )


        cursor.execute(
            """
            SELECT
                users.id,
                users.full_name,
                users.email,
                users.password_hash,
                users.team_id,
                roles.role_name
            FROM users
            JOIN roles
                ON users.role_id = roles.id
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
                "message": "Invalid email or password."
            }


        user_id = user[0]

        full_name = user[1]

        user_email = user[2]

        stored_password_hash = user[3]

        team_id = user[4]

        role = user[5]


       
       

        if not verify_password(
            data.password,
            stored_password_hash
        ):

            return {
                "status": "error",
                "message": "Invalid email or password."
            }


       

        access_token = create_access_token(
            user_id=user_id,
            role=role,
            team_id=team_id
        )



        return {
            "status": "success",

            "message": "Login successful.",

            "access_token": access_token,

            "token_type": "bearer",

            "expires_in_minutes":
                ACCESS_TOKEN_EXPIRE_MINUTES,

            "user": {
                "id": user_id,
                "full_name": full_name,
                "email": user_email,
                "role": role,
                "team_id": team_id
            }
        }


    except Exception as error:

        print(
            "LOGIN ERROR:",
            error
        )


        return {
            "status": "error",
            "message": "Login failed."
        }


    finally:

        cursor.close()
        connection.close()




@router.get("/auth/me")
def get_authenticated_user(
    current_user: dict = Depends(
        get_current_user
    )
):

    return {
        "status": "success",
        "user": current_user
    }
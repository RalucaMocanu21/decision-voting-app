from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status
)

from pydantic import BaseModel

import hashlib
import secrets

from backend.database import get_connection
from backend.auth import get_current_user


router = APIRouter()


MINIMUM_CONTESTATIONS = 2




class ContestRequest(BaseModel):
    reason: str
    is_anonymous: bool = False
    anonymous_token: str | None = None




def hash_token(token: str):

    return hashlib.sha256(
        token.encode("utf-8")
    ).hexdigest()


def get_team_proposal(
    cursor,
    proposal_id: int,
    team_id: int
):

    cursor.execute(
        """
        SELECT
            id,
            status,
            team_id,
            title
        FROM proposals
        WHERE id = %s
        AND team_id = %s
        """,
        (
            proposal_id,
            team_id
        )
    )

    return cursor.fetchone()


def notify_team(
    cursor,
    team_id: int,
    title: str,
    message: str,
    notification_type: str,
    related_id: int
):

    cursor.execute(
        """
        SELECT id
        FROM users
        WHERE team_id = %s
        """,
        (
            team_id,
        )
    )

    users = cursor.fetchall()


    for user in users:

        receiver_id = user[0]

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
                receiver_id,
                title,
                message,
                notification_type,
                related_id
            )
        )




@router.post(
    "/proposals/{proposal_id}/anonymous-contestation-token"
)
def get_anonymous_contestation_token(
    proposal_id: int,
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        user_id = current_user["id"]

        role_name = current_user["role"]

        user_team_id = current_user["team_id"]


       

        if user_team_id is None:

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Your account is not assigned "
                    "to a team."
                )
            )


        

        if role_name != "member":

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Only team members can submit "
                    "contestations."
                )
            )


    

        proposal = get_team_proposal(
            cursor,
            proposal_id,
            user_team_id
        )


        if not proposal:

            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=(
                    "Proposal not found or it does not "
                    "belong to your team."
                )
            )


        proposal_status = proposal[1]



        allowed_statuses = [
            "in_review",
            "approved",
            "rejected",
            "contested"
        ]


        if (
            proposal_status
            not in allowed_statuses
        ):

            return {
                "status": "error",
                "message": (
                    "This proposal cannot be "
                    "contested yet."
                )
            }


        

        cursor.execute(
            """
            SELECT id
            FROM contestations
            WHERE proposal_id = %s
            AND user_id = %s
            """,
            (
                proposal_id,
                user_id
            )
        )


        visible_contestation = (
            cursor.fetchone()
        )


        if visible_contestation:

            return {
                "status": "error",
                "message": (
                    "You already submitted a "
                    "contestation for this proposal."
                )
            }


       

        cursor.execute(
            """
            SELECT
                id,
                token,
                used
            FROM anonymous_contestation_tokens
            WHERE proposal_id = %s
            AND user_id = %s
            """,
            (
                proposal_id,
                user_id
            )
        )


        existing = cursor.fetchone()


    

        if existing:

            token_id = existing[0]
            used = existing[2]


            if used:

                return {
                    "status": "error",
                    "message": (
                        "You already submitted a "
                        "contestation for this proposal."
                    )
                }


         

            raw_token = (
                secrets.token_urlsafe(
                    32
                )
            )


            token_hash = hash_token(
                raw_token
            )


            cursor.execute(
                """
                UPDATE anonymous_contestation_tokens
                SET token = %s
                WHERE id = %s
                """,
                (
                    token_hash,
                    token_id
                )
            )


       

        else:

            raw_token = (
                secrets.token_urlsafe(
                    32
                )
            )


            token_hash = hash_token(
                raw_token
            )


            cursor.execute(
                """
                INSERT INTO anonymous_contestation_tokens (
                    proposal_id,
                    user_id,
                    token,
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
                    proposal_id,
                    user_id,
                    token_hash
                )
            )


        connection.commit()


        return {
            "status": "success",
            "anonymous_token": raw_token
        }


    except HTTPException:

        connection.rollback()
        raise


    except Exception as error:

        connection.rollback()

        print(
            "ANONYMOUS CONTEST TOKEN ERROR:",
            error
        )


        return {
            "status": "error",
            "message": (
                "Could not generate anonymous "
                "contestation token."
            )
        }


    finally:

        cursor.close()
        connection.close()



@router.post(
    "/proposals/{proposal_id}/contest"
)
def contest_proposal(
    proposal_id: int,
    contest: ContestRequest,
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        user_id = current_user["id"]

        role_name = current_user["role"]

        user_team_id = current_user["team_id"]


       

        if user_team_id is None:

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Your account is not assigned "
                    "to a team."
                )
            )


      

        if role_name != "member":

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Only team members can "
                    "contest decisions."
                )
            )



        reason = (
            contest.reason.strip()
        )


        if not reason:

            return {
                "status": "error",
                "message": (
                    "Contestation reason is required."
                )
            }


       

        proposal = get_team_proposal(
            cursor,
            proposal_id,
            user_team_id
        )


        if not proposal:

            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=(
                    "Proposal not found or it does not "
                    "belong to your team."
                )
            )


        current_status = proposal[1]

        proposal_team_id = proposal[2]

        proposal_title = proposal[3]


       

        allowed_statuses = [
            "in_review",
            "approved",
            "rejected",
            "contested"
        ]


        if (
            current_status
            not in allowed_statuses
        ):

            return {
                "status": "error",
                "message": (
                    "This proposal cannot be "
                    "contested yet."
                )
            }


       

        if contest.is_anonymous:


            if not contest.anonymous_token:

                return {
                    "status": "error",
                    "message": (
                        "Anonymous contestation "
                        "token is required."
                    )
                }


            cursor.execute(
                """
                SELECT id
                FROM contestations
                WHERE proposal_id = %s
                AND user_id = %s
                """,
                (
                    proposal_id,
                    user_id
                )
            )


            visible_duplicate = (
                cursor.fetchone()
            )


            if visible_duplicate:

                return {
                    "status": "error",
                    "message": (
                        "You already contested "
                        "this proposal."
                    )
                }


            

            submitted_token_hash = (
                hash_token(
                    contest.anonymous_token
                )
            )


           

            cursor.execute(
                """
                SELECT
                    id,
                    used
                FROM anonymous_contestation_tokens
                WHERE proposal_id = %s
                AND user_id = %s
                AND token = %s
                """,
                (
                    proposal_id,
                    user_id,
                    submitted_token_hash
                )
            )


            token_data = (
                cursor.fetchone()
            )


            if not token_data:

                return {
                    "status": "error",
                    "message": (
                        "Invalid anonymous "
                        "contestation token."
                    )
                }


            token_id = token_data[0]

            token_used = token_data[1]


            if token_used:

                return {
                    "status": "error",
                    "message": (
                        "You already submitted a "
                        "contestation for this proposal."
                    )
                }


    

            cursor.execute(
                """
                INSERT INTO contestations (
                    proposal_id,
                    user_id,
                    reason,
                    is_anonymous
                )
                VALUES (
                    %s,
                    NULL,
                    %s,
                    TRUE
                )
                """,
                (
                    proposal_id,
                    reason
                )
            )


        

            cursor.execute(
                """
                UPDATE anonymous_contestation_tokens
                SET used = TRUE
                WHERE id = %s
                """,
                (
                    token_id,
                )
            )


      

        else:



            cursor.execute(
                """
                SELECT id
                FROM contestations
                WHERE proposal_id = %s
                AND user_id = %s
                """,
                (
                    proposal_id,
                    user_id
                )
            )


            duplicate = (
                cursor.fetchone()
            )


            if duplicate:

                return {
                    "status": "error",
                    "message": (
                        "You already contested "
                        "this proposal."
                    )
                }


           

            cursor.execute(
                """
                SELECT used
                FROM anonymous_contestation_tokens
                WHERE proposal_id = %s
                AND user_id = %s
                """,
                (
                    proposal_id,
                    user_id
                )
            )


            anonymous_record = (
                cursor.fetchone()
            )


            if (
                anonymous_record
                and anonymous_record[0]
            ):

                return {
                    "status": "error",
                    "message": (
                        "You already contested "
                        "this proposal."
                    )
                }


           

            cursor.execute(
                """
                INSERT INTO contestations (
                    proposal_id,
                    user_id,
                    reason,
                    is_anonymous
                )
                VALUES (
                    %s,
                    %s,
                    %s,
                    FALSE
                )
                """,
                (
                    proposal_id,
                    user_id,
                    reason
                )
            )


       

        cursor.execute(
            """
            SELECT COUNT(*)
            FROM contestations
            WHERE proposal_id = %s
            """,
            (
                proposal_id,
            )
        )


        total_contestations = (
            cursor.fetchone()[0]
        )


        proposal_updated = False


     

        if (
            total_contestations
            >= MINIMUM_CONTESTATIONS
            and
            current_status != "contested"
        ):

            new_status = "contested"



            cursor.execute(
                """
                UPDATE proposals
                SET status = %s
                WHERE id = %s
                AND team_id = %s
                """,
                (
                    new_status,
                    proposal_id,
                    proposal_team_id
                )
            )


        

            changed_by = (
                None
                if contest.is_anonymous
                else user_id
            )


            cursor.execute(
                """
                INSERT INTO decision_history (
                    proposal_id,
                    old_status,
                    new_status,
                    changed_by,
                    comment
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
                    proposal_id,
                    current_status,
                    new_status,
                    changed_by,
                    (
                        "Proposal automatically marked "
                        "as contested after reaching the "
                        "contestation threshold."
                    )
                )
            )



            notify_team(
                cursor=cursor,
                team_id=proposal_team_id,
                title="Proposal Contested",
                message=(
                    f'The proposal "{proposal_title}" '
                    f"has reached the contestation threshold."
                ),
                notification_type="proposal",
                related_id=proposal_id
            )


            proposal_updated = True


        connection.commit()


        return {
            "status": "success",

            "message": (
                "Anonymous contestation submitted successfully."
                if contest.is_anonymous
                else
                "Contestation submitted successfully."
            ),

            "proposal_id":
                proposal_id,

            "total_contestations":
                total_contestations,

            "minimum_required":
                MINIMUM_CONTESTATIONS,

            "proposal_updated":
                proposal_updated
        }


    except HTTPException:

        connection.rollback()
        raise


    except Exception as error:

        connection.rollback()


        print(
            "CONTEST PROPOSAL ERROR:",
            error
        )


        return {
            "status": "error",
            "message": (
                "Could not submit contestation."
            )
        }


    finally:

        cursor.close()
        connection.close()



@router.get(
    "/proposals/{proposal_id}/contestations"
)
def get_contestations(
    proposal_id: int,
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        user_team_id = (
            current_user["team_id"]
        )


       

        if user_team_id is None:

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Your account is not assigned "
                    "to a team."
                )
            )


    

        proposal = get_team_proposal(
            cursor,
            proposal_id,
            user_team_id
        )


        if not proposal:

            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=(
                    "Proposal not found or it does not "
                    "belong to your team."
                )
            )



        cursor.execute(
            """
            SELECT
                contestations.id,
                contestations.reason,
                contestations.is_anonymous,
                contestations.created_at,
                users.full_name
            FROM contestations

            LEFT JOIN users
                ON contestations.user_id = users.id

            WHERE contestations.proposal_id = %s

            ORDER BY contestations.created_at DESC
            """,
            (
                proposal_id,
            )
        )


        contestations = (
            cursor.fetchall()
        )


        results = []


        for item in contestations:

            if item[2]:

                display_user = (
                    "Anonymous member"
                )

            else:

                display_user = (
                    item[4]
                    if item[4]
                    else "Unknown member"
                )


            results.append(
                {
                    "id":
                        item[0],

                    "reason":
                        item[1],

                    "is_anonymous":
                        item[2],

                    "created_at":
                        item[3],

                    "user":
                        display_user
                }
            )


        return {
            "status": "success",
            "proposal_id": proposal_id,
            "total_contestations":
                len(results),
            "contestations":
                results
        }


    except HTTPException:

        raise


    except Exception as error:

        print(
            "GET CONTESTATIONS ERROR:",
            error
        )


        return {
            "status": "error",
            "proposal_id": proposal_id,
            "total_contestations": 0,
            "contestations": []
        }


    finally:

        cursor.close()
        connection.close()
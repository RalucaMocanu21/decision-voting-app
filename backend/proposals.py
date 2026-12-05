from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status
)

from pydantic import BaseModel
from typing import List
from datetime import datetime

from backend.database import get_connection
from backend.auth import get_current_user


router = APIRouter()



class CreateProposal(BaseModel):
    title: str
    description: str
    vote_type: str
    visibility: str
    weighted_vote: bool
    minimum_votes: int
    end_date: datetime
    options: List[str]


class UpdateProposal(BaseModel):
    title: str
    description: str
    vote_type: str
    visibility: str
    weighted_vote: bool
    minimum_votes: int
    end_date: datetime
    options: List[str]


class DecisionRequest(BaseModel):
    decision: str
    comment: str = ""




def can_manage_proposals(role_name: str):

    return role_name in [
        "team_leader",
        "manager",
        "admin"
    ]


def require_team(current_user: dict):

    team_id = current_user.get("team_id")

    if team_id is None:

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is not assigned to a team."
        )

    return team_id


def notify_team(
    cursor,
    team_id: int,
    title: str,
    message: str,
    notification_type: str,
    related_id: int,
    excluded_user_id=None
):

    if excluded_user_id is None:

        cursor.execute(
            """
            SELECT id
            FROM users
            WHERE team_id = %s
            """,
            (team_id,)
        )

    else:

        cursor.execute(
            """
            SELECT id
            FROM users
            WHERE team_id = %s
            AND id != %s
            """,
            (
                team_id,
                excluded_user_id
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
            VALUES (%s, %s, %s, %s, %s)
            """,
            (
                receiver_id,
                title,
                message,
                notification_type,
                related_id
            )
        )


def get_team_proposal(
    cursor,
    proposal_id: int,
    team_id: int
):

    cursor.execute(
        """
        SELECT
            id,
            title,
            description,
            vote_type,
            visibility,
            weighted_vote,
            minimum_votes,
            status,
            start_date,
            end_date,
            created_by,
            team_id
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




@router.post("/proposals")
def create_proposal(
    proposal: CreateProposal,
    current_user: dict = Depends(get_current_user)
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        user_id = current_user["id"]
        role_name = current_user["role"]

        team_id = require_team(
            current_user
        )


      

        if not can_manage_proposals(
            role_name
        ):

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Only team leaders, managers or admins "
                    "can create proposals."
                )
            )


      

        if len(proposal.options) < 2:

            return {
                "status": "error",
                "message": "A proposal must have at least two options."
            }


       

        if proposal.minimum_votes < 1:

            return {
                "status": "error",
                "message": "Minimum votes must be at least 1."
            }


       

        if (
            proposal.vote_type == "task_assignment"
            and proposal.visibility == "anonymous"
        ):

            return {
                "status": "error",
                "message": "Task Assignment cannot use anonymous voting."
            }


      

        cursor.execute(
            """
            INSERT INTO proposals (
                title,
                description,
                vote_type,
                visibility,
                weighted_vote,
                minimum_votes,
                end_date,
                created_by,
                team_id
            )
            VALUES (
                %s,
                %s,
                %s,
                %s,
                %s,
                %s,
                %s,
                %s,
                %s
            )
            RETURNING id
            """,
            (
                proposal.title.strip(),
                proposal.description.strip(),
                proposal.vote_type,
                proposal.visibility,
                proposal.weighted_vote,
                proposal.minimum_votes,
                proposal.end_date,
                user_id,
                team_id
            )
        )

        proposal_id = cursor.fetchone()[0]


       

        for option in proposal.options:

            option_text = option.strip()

            if not option_text:
                continue

            cursor.execute(
                """
                INSERT INTO proposal_options (
                    proposal_id,
                    option_text
                )
                VALUES (%s, %s)
                """,
                (
                    proposal_id,
                    option_text
                )
            )


       

        notify_team(
            cursor=cursor,
            team_id=team_id,
            title="New Voting Proposal",
            message=(
                f'A new proposal "{proposal.title}" '
                f"is available for voting."
            ),
            notification_type="proposal",
            related_id=proposal_id,
            excluded_user_id=user_id
        )


        connection.commit()


        return {
            "status": "success",
            "message": "Proposal created successfully.",
            "proposal_id": proposal_id
        }


    except HTTPException:

        connection.rollback()
        raise


    except Exception as error:

        connection.rollback()

        print(
            "CREATE PROPOSAL ERROR:",
            error
        )

        return {
            "status": "error",
            "message": "Could not create proposal."
        }


    finally:

        cursor.close()
        connection.close()




@router.get("/proposals")
def get_proposals(
    current_user: dict = Depends(get_current_user)
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        team_id = require_team(
            current_user
        )


        cursor.execute(
            """
            SELECT
                proposals.id,
                proposals.title,
                proposals.description,
                proposals.vote_type,
                proposals.visibility,
                proposals.weighted_vote,
                proposals.minimum_votes,
                proposals.status,
                proposals.start_date,
                proposals.end_date,
                users.full_name,
                teams.team_name,
                proposals.team_id
            FROM proposals

            JOIN users
                ON proposals.created_by = users.id

            JOIN teams
                ON proposals.team_id = teams.id

            WHERE proposals.team_id = %s

            ORDER BY proposals.created_at DESC
            """,
            (
                team_id,
            )
        )


        proposals = cursor.fetchall()


        return [
            {
                "id": item[0],
                "title": item[1],
                "description": item[2],
                "vote_type": item[3],
                "visibility": item[4],
                "weighted_vote": item[5],
                "minimum_votes": item[6],
                "status": item[7],
                "start_date": item[8],
                "end_date": item[9],
                "created_by": item[10],
                "team_name": item[11],
                "team_id": item[12]
            }
            for item in proposals
        ]


    except HTTPException:
        raise


    except Exception as error:

        print(
            "GET PROPOSALS ERROR:",
            error
        )

        return []


    finally:

        cursor.close()
        connection.close()




@router.get("/proposals/{proposal_id}")
def get_proposal(
    proposal_id: int,
    current_user: dict = Depends(get_current_user)
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        team_id = require_team(
            current_user
        )


        cursor.execute(
            """
            SELECT
                proposals.id,
                proposals.title,
                proposals.description,
                proposals.vote_type,
                proposals.visibility,
                proposals.weighted_vote,
                proposals.minimum_votes,
                proposals.status,
                proposals.start_date,
                proposals.end_date,
                users.full_name,
                teams.team_name,
                proposals.team_id
            FROM proposals

            JOIN users
                ON proposals.created_by = users.id

            JOIN teams
                ON proposals.team_id = teams.id

            WHERE proposals.id = %s
            AND proposals.team_id = %s
            """,
            (
                proposal_id,
                team_id
            )
        )


        proposal = cursor.fetchone()


        if not proposal:

            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=(
                    "Proposal not found or it does not belong "
                    "to your team."
                )
            )


        cursor.execute(
            """
            SELECT
                id,
                option_text
            FROM proposal_options
            WHERE proposal_id = %s
            ORDER BY id
            """,
            (
                proposal_id,
            )
        )


        options = cursor.fetchall()


        return {
            "id": proposal[0],
            "title": proposal[1],
            "description": proposal[2],
            "vote_type": proposal[3],
            "visibility": proposal[4],
            "weighted_vote": proposal[5],
            "minimum_votes": proposal[6],
            "status": proposal[7],
            "start_date": proposal[8],
            "end_date": proposal[9],
            "created_by": proposal[10],
            "team_name": proposal[11],
            "team_id": proposal[12],
            "options": [
                {
                    "id": option[0],
                    "option_text": option[1]
                }
                for option in options
            ]
        }


    finally:

        cursor.close()
        connection.close()




@router.put("/proposals/{proposal_id}")
def update_proposal(
    proposal_id: int,
    data: UpdateProposal,
    current_user: dict = Depends(get_current_user)
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        role_name = current_user["role"]

        team_id = require_team(
            current_user
        )


        

        if not can_manage_proposals(
            role_name
        ):

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to update proposals."
            )


        

        proposal = get_team_proposal(
            cursor,
            proposal_id,
            team_id
        )


        if not proposal:

            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=(
                    "Proposal not found or it does not belong "
                    "to your team."
                )
            )


       

        if len(data.options) < 2:

            return {
                "status": "error",
                "message": "A proposal must have at least two options."
            }


        if (
            data.vote_type == "task_assignment"
            and data.visibility == "anonymous"
        ):

            return {
                "status": "error",
                "message": "Task Assignment cannot use anonymous voting."
            }


       

        cursor.execute(
            """
            UPDATE proposals
            SET
                title = %s,
                description = %s,
                vote_type = %s,
                visibility = %s,
                weighted_vote = %s,
                minimum_votes = %s,
                end_date = %s
            WHERE id = %s
            AND team_id = %s
            """,
            (
                data.title.strip(),
                data.description.strip(),
                data.vote_type,
                data.visibility,
                data.weighted_vote,
                data.minimum_votes,
                data.end_date,
                proposal_id,
                team_id
            )
        )


       

        cursor.execute(
            """
            DELETE FROM votes
            WHERE proposal_id = %s
            """,
            (
                proposal_id,
            )
        )


        cursor.execute(
            """
            DELETE FROM proposal_options
            WHERE proposal_id = %s
            """,
            (
                proposal_id,
            )
        )


        for option in data.options:

            option_text = option.strip()

            if not option_text:
                continue

            cursor.execute(
                """
                INSERT INTO proposal_options (
                    proposal_id,
                    option_text
                )
                VALUES (%s, %s)
                """,
                (
                    proposal_id,
                    option_text
                )
            )


        connection.commit()


        return {
            "status": "success",
            "message": "Proposal updated successfully."
        }


    except HTTPException:

        connection.rollback()
        raise


    except Exception as error:

        connection.rollback()

        print(
            "UPDATE PROPOSAL ERROR:",
            error
        )

        return {
            "status": "error",
            "message": "Could not update proposal."
        }


    finally:

        cursor.close()
        connection.close()




@router.delete("/proposals/{proposal_id}")
def delete_proposal(
    proposal_id: int,
    current_user: dict = Depends(get_current_user)
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        role_name = current_user["role"]

        team_id = require_team(
            current_user
        )


        if not can_manage_proposals(
            role_name
        ):

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to delete proposals."
            )


        proposal = get_team_proposal(
            cursor,
            proposal_id,
            team_id
        )


        if not proposal:

            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=(
                    "Proposal not found or it does not belong "
                    "to your team."
                )
            )


        cursor.execute(
            """
            DELETE FROM proposals
            WHERE id = %s
            AND team_id = %s
            """,
            (
                proposal_id,
                team_id
            )
        )


        connection.commit()


        return {
            "status": "success",
            "message": "Proposal deleted successfully."
        }


    except HTTPException:

        connection.rollback()
        raise


    except Exception as error:

        connection.rollback()

        print(
            "DELETE PROPOSAL ERROR:",
            error
        )

        return {
            "status": "error",
            "message": "Could not delete proposal."
        }


    finally:

        cursor.close()
        connection.close()




@router.post("/proposals/{proposal_id}/close")
def close_proposal(
    proposal_id: int,
    current_user: dict = Depends(get_current_user)
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        user_id = current_user["id"]
        role_name = current_user["role"]

        team_id = require_team(
            current_user
        )


        if not can_manage_proposals(
            role_name
        ):

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to close proposals."
            )


        cursor.execute(
            """
            SELECT
                id,
                status,
                minimum_votes,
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


        proposal = cursor.fetchone()


        if not proposal:

            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=(
                    "Proposal not found or it does not belong "
                    "to your team."
                )
            )


        old_status = proposal[1]
        minimum_votes = proposal[2]
        proposal_title = proposal[4]


        if old_status != "proposed":

            return {
                "status": "error",
                "message": "Proposal is not active."
            }


       

        cursor.execute(
            """
            SELECT COUNT(*)
            FROM votes
            WHERE proposal_id = %s
            """,
            (
                proposal_id,
            )
        )


        total_votes = cursor.fetchone()[0]

        winner = None


       

        if total_votes < minimum_votes:

            new_status = "rejected"

            decision_comment = (
                "Proposal rejected because minimum "
                "vote threshold was not reached."
            )

            notification_title = (
                "Proposal Rejected"
            )

            notification_message = (
                f'The proposal "{proposal_title}" '
                f"was rejected because the minimum "
                f"vote threshold was not reached."
            )


       

        else:

            new_status = "in_review"

            decision_comment = (
                "Voting ended successfully. "
                "Proposal moved to review."
            )


            cursor.execute(
                """
                SELECT
                    proposal_options.id,
                    proposal_options.option_text,
                    COUNT(votes.id) AS simple_votes,
                    COALESCE(
                        SUM(votes.vote_weight),
                        0
                    ) AS weighted_score
                FROM proposal_options

                LEFT JOIN votes
                    ON proposal_options.id = votes.option_id

                WHERE proposal_options.proposal_id = %s

                GROUP BY
                    proposal_options.id,
                    proposal_options.option_text

                ORDER BY
                    weighted_score DESC,
                    simple_votes DESC

                LIMIT 1
                """,
                (
                    proposal_id,
                )
            )


            winner_data = cursor.fetchone()


            if winner_data:

                winner = {
                    "option_id": winner_data[0],
                    "option_text": winner_data[1],
                    "simple_votes": winner_data[2],
                    "weighted_score": winner_data[3]
                }


            notification_title = (
                "Voting Closed"
            )

            notification_message = (
                f'Voting for "{proposal_title}" has ended. '
                f"The proposal is now under review."
            )


       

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
                team_id
            )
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
            VALUES (%s, %s, %s, %s, %s)
            """,
            (
                proposal_id,
                old_status,
                new_status,
                user_id,
                decision_comment
            )
        )


      

        notify_team(
            cursor=cursor,
            team_id=team_id,
            title=notification_title,
            message=notification_message,
            notification_type="proposal",
            related_id=proposal_id,
            excluded_user_id=user_id
        )


        connection.commit()


        return {
            "status": "success",
            "message": decision_comment,
            "proposal_id": proposal_id,
            "old_status": old_status,
            "new_status": new_status,
            "total_votes": total_votes,
            "minimum_votes": minimum_votes,
            "winner": winner
        }


    except HTTPException:

        connection.rollback()
        raise


    except Exception as error:

        connection.rollback()

        print(
            "CLOSE PROPOSAL ERROR:",
            error
        )

        return {
            "status": "error",
            "message": "Could not close proposal."
        }


    finally:

        cursor.close()
        connection.close()




@router.post("/proposals/{proposal_id}/decision")
def decide_proposal(
    proposal_id: int,
    data: DecisionRequest,
    current_user: dict = Depends(get_current_user)
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        user_id = current_user["id"]
        role_name = current_user["role"]

        team_id = require_team(
            current_user
        )


        if not can_manage_proposals(
            role_name
        ):

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "You do not have permission "
                    "to make final decisions."
                )
            )


        cursor.execute(
            """
            SELECT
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


        proposal = cursor.fetchone()


        if not proposal:

            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=(
                    "Proposal not found or it does not belong "
                    "to your team."
                )
            )


        old_status = proposal[0]
        proposal_title = proposal[2]


        if data.decision not in [
            "approved",
            "rejected"
        ]:

            return {
                "status": "error",
                "message": "Decision must be approved or rejected."
            }


        cursor.execute(
            """
            UPDATE proposals
            SET status = %s
            WHERE id = %s
            AND team_id = %s
            """,
            (
                data.decision,
                proposal_id,
                team_id
            )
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
            VALUES (%s, %s, %s, %s, %s)
            """,
            (
                proposal_id,
                old_status,
                data.decision,
                user_id,
                data.comment
            )
        )


        if data.decision == "approved":

            notification_title = (
                "Proposal Approved"
            )

            notification_message = (
                f'The proposal "{proposal_title}" '
                f"was approved."
            )

        else:

            notification_title = (
                "Proposal Rejected"
            )

            notification_message = (
                f'The proposal "{proposal_title}" '
                f"was rejected."
            )


        notify_team(
            cursor=cursor,
            team_id=team_id,
            title=notification_title,
            message=notification_message,
            notification_type="proposal",
            related_id=proposal_id,
            excluded_user_id=user_id
        )


        connection.commit()


        return {
            "status": "success",
            "message": (
                f"Proposal marked as {data.decision}."
            ),
            "old_status": old_status,
            "new_status": data.decision
        }


    except HTTPException:

        connection.rollback()
        raise


    except Exception as error:

        connection.rollback()

        print(
            "DECISION ERROR:",
            error
        )

        return {
            "status": "error",
            "message": "Could not update proposal decision."
        }


    finally:

        cursor.close()
        connection.close()
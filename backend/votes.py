from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status
)

from pydantic import BaseModel
from datetime import datetime
from typing import Optional

import hashlib
import secrets

from backend.database import get_connection
from backend.auth import get_current_user


router = APIRouter()



class VoteRequest(BaseModel):
    option_id: int
    display_name: Optional[str] = None
    anonymous_token: Optional[str] = None




def hash_token(token: str):

    return hashlib.sha256(
        token.encode("utf-8")
    ).hexdigest()


def get_proposal(
    cursor,
    proposal_id: int,
    team_id: int
):

    cursor.execute(
        """
        SELECT
            id,
            weighted_vote,
            end_date,
            status,
            team_id,
            visibility,
            vote_type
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


def get_user_details(
    cursor,
    user_id: int
):

    cursor.execute(
        """
        SELECT
            users.id,
            users.full_name,
            users.team_id,
            roles.role_name,
            roles.vote_weight
        FROM users

        JOIN roles
            ON users.role_id = roles.id

        WHERE users.id = %s
        """,
        (
            user_id,
        )
    )

    return cursor.fetchone()


def validate_proposal_access(
    proposal,
    team_id: int
):

    if not proposal:

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=(
                "Proposal not found or it does not belong "
                "to your team."
            )
        )

    proposal_team_id = proposal[4]

    if (
        int(proposal_team_id)
        != int(team_id)
    ):

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "You can only access proposals "
                "from your own team."
            )
        )



#anonim
@router.post(
    "/proposals/{proposal_id}/anonymous-token"
)
def generate_anonymous_token(
    proposal_id: int,
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        user_id = current_user["id"]
        user_team_id = current_user["team_id"]


    

        if user_team_id is None:

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is not assigned to a team."
            )



        proposal = get_proposal(
            cursor,
            proposal_id,
            user_team_id
        )


        validate_proposal_access(
            proposal,
            user_team_id
        )


        proposal_status = proposal[3]
        visibility = proposal[5]
        vote_type = proposal[6]


    

        if visibility != "anonymous":

            return {
                "status": "error",
                "message": (
                    "This proposal does not use "
                    "anonymous voting."
                )
            }


      

        if vote_type == "task_assignment":

            return {
                "status": "error",
                "message": (
                    "Task Assignment cannot use "
                    "anonymous voting."
                )
            }


       

        if proposal_status != "proposed":

            return {
                "status": "error",
                "message": "Voting is closed."
            }


    

        end_date = proposal[2]

        if (
            end_date
            and datetime.now() > end_date
        ):

            return {
                "status": "error",
                "message": "Voting period has expired."
            }


       

        cursor.execute(
            """
            SELECT id
            FROM votes
            WHERE proposal_id = %s
            AND user_id = %s
            """,
            (
                proposal_id,
                user_id
            )
        )


        normal_vote = cursor.fetchone()


        if normal_vote:

            return {
                "status": "error",
                "message": (
                    "You already voted on this proposal."
                )
            }


       

        cursor.execute(
            """
            SELECT
                id,
                used
            FROM anonymous_vote_tokens
            WHERE proposal_id = %s
            AND user_id = %s
            """,
            (
                proposal_id,
                user_id
            )
        )


        existing_token = cursor.fetchone()


       

        if existing_token:

            token_id = existing_token[0]
            token_used = existing_token[1]


            if token_used:

                return {
                    "status": "error",
                    "message": (
                        "You already voted on this proposal."
                    )
                }


            token = secrets.token_urlsafe(
                32
            )


            token_hash = hash_token(
                token
            )


            cursor.execute(
                """
                UPDATE anonymous_vote_tokens
                SET token_hash = %s
                WHERE id = %s
                """,
                (
                    token_hash,
                    token_id
                )
            )


     

        else:

            token = secrets.token_urlsafe(
                32
            )


            token_hash = hash_token(
                token
            )

            #anonim
            cursor.execute(
                """
                INSERT INTO anonymous_vote_tokens (
                    proposal_id,
                    user_id,
                    token_hash,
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
            "anonymous_token": token
        }


    except HTTPException:

        connection.rollback()
        raise


    except Exception as error:

        connection.rollback()

        print(
            "ANONYMOUS TOKEN ERROR:",
            error
        )


        return {
            "status": "error",
            "message": (
                "Could not generate anonymous "
                "voting token."
            )
        }


    finally:

        cursor.close()
        connection.close()




@router.post(
    "/proposals/{proposal_id}/vote"
)
def vote_proposal(
    proposal_id: int,
    vote: VoteRequest,
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        user_id = current_user["id"]
        user_team_id = current_user["team_id"]


       

        if user_team_id is None:

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is not assigned to a team."
            )



        proposal = get_proposal(
            cursor,
            proposal_id,
            user_team_id
        )


        validate_proposal_access(
            proposal,
            user_team_id
        )


        weighted_vote = proposal[1]
        end_date = proposal[2]
        proposal_status = proposal[3]
        visibility = proposal[5]
        vote_type = proposal[6]


       

        if proposal_status != "proposed":

            return {
                "status": "error",
                "message": "Voting is closed."
            }



        if (
            end_date
            and datetime.now() > end_date
        ):

            return {
                "status": "error",
                "message": "Voting period has expired."
            }


       

        user = get_user_details(
            cursor,
            user_id
        )


        if not user:

            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authenticated user no longer exists."
            )


        user_full_name = user[1]
        database_team_id = user[2]
        role_weight = user[4]


       

        if (
            int(database_team_id)
            != int(user_team_id)
        ):

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invalid team information."
            )


      

        cursor.execute(
            """
            SELECT id
            FROM proposal_options
            WHERE id = %s
            AND proposal_id = %s
            """,
            (
                vote.option_id,
                proposal_id
            )
        )


        option = cursor.fetchone()


        if not option:

            return {
                "status": "error",
                "message": "Invalid voting option."
            }


        

        if (
            vote_type == "task_assignment"
            and visibility == "anonymous"
        ):

            return {
                "status": "error",
                "message": (
                    "Task Assignment cannot use "
                    "anonymous voting."
                )
            }


      

        if vote_type == "task_assignment":

            final_vote_weight = 1

        # Vot ponderat
        elif weighted_vote:

            final_vote_weight = (
                role_weight
                if role_weight is not None
                else 1
            )


        else:

            final_vote_weight = 1


      

        if visibility == "anonymous":

           

            if not vote.anonymous_token:

                return {
                    "status": "error",
                    "message": (
                        "Anonymous voting token "
                        "is required."
                    )
                }


           

            cursor.execute(
                """
                SELECT id
                FROM votes
                WHERE proposal_id = %s
                AND user_id = %s
                """,
                (
                    proposal_id,
                    user_id
                )
            )


            normal_vote = cursor.fetchone()


            if normal_vote:

                return {
                    "status": "error",
                    "message": (
                        "You already voted on this proposal."
                    )
                }


         

            submitted_token_hash = (
                hash_token(
                    vote.anonymous_token
                )
            )


           

            cursor.execute(
                """
                SELECT
                    id,
                    used
                FROM anonymous_vote_tokens
                WHERE proposal_id = %s
                AND user_id = %s
                AND token_hash = %s
                """,
                (
                    proposal_id,
                    user_id,
                    submitted_token_hash
                )
            )


            token_record = (
                cursor.fetchone()
            )


            if not token_record:

                return {
                    "status": "error",
                    "message": (
                        "Invalid anonymous voting token."
                    )
                }


            token_id = token_record[0]
            token_used = token_record[1]


            if token_used:

                return {
                    "status": "error",
                    "message": (
                        "You already voted on this proposal."
                    )
                }


         
            #anonim
            cursor.execute(
                """
                UPDATE anonymous_vote_tokens
                SET used = TRUE
                WHERE id = %s
                """,
                (
                    token_id,
                )
            )


            

            cursor.execute(
                """
                INSERT INTO votes (
                    proposal_id,
                    user_id,
                    option_id,
                    vote_weight,
                    is_anonymous,
                    display_name,
                    created_at
                )
                VALUES (
                    %s,
                    NULL,
                    %s,
                    %s,
                    TRUE,
                    NULL,
                    NULL
                )
                """,
                (
                    proposal_id,
                    vote.option_id,
                    final_vote_weight
                )
            )


            connection.commit()


            return {
                "status": "success",
                "message": (
                    "Anonymous vote submitted successfully."
                ),
                "anonymous": True
            }



        if vote_type == "task_assignment":


            cursor.execute(
                """
                SELECT id
                FROM proposal_options
                WHERE id = %s
                AND proposal_id = %s
                FOR UPDATE
                """,
                (
                    vote.option_id,
                    proposal_id
                )
            )


            selected_task = (
                cursor.fetchone()
            )


            if not selected_task:

                return {
                    "status": "error",
                    "message": (
                        "Selected task does not exist."
                    )
                }



            cursor.execute(
                """
                SELECT
                    votes.user_id,
                    users.full_name
                FROM votes

                JOIN users
                    ON users.id = votes.user_id

                WHERE votes.proposal_id = %s
                AND votes.option_id = %s
                AND votes.user_id IS NOT NULL
                AND votes.user_id <> %s

                LIMIT 1
                """,
                (
                    proposal_id,
                    vote.option_id,
                    user_id
                )
            )


            existing_task_owner = (
                cursor.fetchone()
            )


            if existing_task_owner:

                return {
                    "status": "error",
                    "message": (
                        "This task is already assigned to "
                        f"{existing_task_owner[1]}."
                    )
                }


         

            cursor.execute(
                """
                SELECT
                    id,
                    option_id
                FROM votes
                WHERE proposal_id = %s
                AND user_id = %s
                LIMIT 1
                """,
                (
                    proposal_id,
                    user_id
                )
            )


            existing_assignment = (
                cursor.fetchone()
            )


            display_name = (
                user_full_name
            )



            if existing_assignment:

                assignment_id = (
                    existing_assignment[0]
                )

                previous_option_id = (
                    existing_assignment[1]
                )



                if (
                    int(previous_option_id)
                    == int(vote.option_id)
                ):

                    connection.commit()

                    return {
                        "status": "success",
                        "message": (
                            "You are already assigned "
                            "to this task."
                        ),
                        "display_name":
                            display_name,
                        "option_id":
                            vote.option_id
                    }


                cursor.execute(
                    """
                    UPDATE votes
                    SET
                        option_id = %s,
                        vote_weight = 1,
                        is_anonymous = FALSE,
                        display_name = %s,
                        created_at = CURRENT_TIMESTAMP
                    WHERE id = %s
                    """,
                    (
                        vote.option_id,
                        display_name,
                        assignment_id
                    )
                )


                connection.commit()


                return {
                    "status": "success",
                    "message": (
                        "Task assignment updated successfully."
                    ),
                    "display_name":
                        display_name,
                    "option_id":
                        vote.option_id
                }


          
            cursor.execute(
                """
                INSERT INTO votes (
                    proposal_id,
                    user_id,
                    option_id,
                    vote_weight,
                    is_anonymous,
                    display_name
                )
                VALUES (
                    %s,
                    %s,
                    %s,
                    1,
                    FALSE,
                    %s
                )
                """,
                (
                    proposal_id,
                    user_id,
                    vote.option_id,
                    display_name
                )
            )


            connection.commit()


            return {
                "status": "success",
                "message": (
                    "Task assignment saved successfully."
                ),
                "display_name":
                    display_name,
                "option_id":
                    vote.option_id
            }


        

        cursor.execute(
            """
            SELECT id
            FROM votes
            WHERE proposal_id = %s
            AND user_id = %s
            """,
            (
                proposal_id,
                user_id
            )
        )


        existing_vote = (
            cursor.fetchone()
        )


        if existing_vote:

            return {
                "status": "error",
                "message": (
                    "You already voted on this proposal."
                )
            }


        

        cursor.execute(
            """
            SELECT used
            FROM anonymous_vote_tokens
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
                    "You already voted on this proposal."
                )
            }


        

        cursor.execute(
            """
            INSERT INTO votes (
                proposal_id,
                user_id,
                option_id,
                vote_weight,
                is_anonymous,
                display_name
            )
            VALUES (
                %s,
                %s,
                %s,
                %s,
                FALSE,
                NULL
            )
            """,
            (
                proposal_id,
                user_id,
                vote.option_id,
                final_vote_weight
            )
        )


        connection.commit()


        return {
            "status": "success",
            "message": (
                "Vote submitted successfully."
            ),
            "vote_weight":
                final_vote_weight,
            "anonymous":
                False
        }


    except HTTPException:

        connection.rollback()

        raise


    except Exception as error:

        connection.rollback()

        print(
            "VOTE ERROR:",
            error
        )


        return {
            "status": "error",
            "message": (
                "An error occurred while submitting the vote."
            )
        }


    finally:

        cursor.close()

        connection.close()



@router.get(
    "/proposals/{proposal_id}/results"
)
def get_results(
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


     

        cursor.execute(
            """
            SELECT
                vote_type,
                visibility,
                weighted_vote,
                team_id
            FROM proposals
            WHERE id = %s
            AND team_id = %s
            """,
            (
                proposal_id,
                user_team_id
            )
        )


        proposal = (
            cursor.fetchone()
        )


        if not proposal:

            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=(
                    "Proposal not found or it does not "
                    "belong to your team."
                )
            )


        vote_type = (
            proposal[0]
        )

        visibility = (
            proposal[1]
        )

        weighted_vote = (
            proposal[2]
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


        options = (
            cursor.fetchall()
        )


        results = []

        total_votes = 0

        total_weighted_score = 0


       

        for option in options:

            option_id = (
                option[0]
            )

            option_text = (
                option[1]
            )

            #calcul ponderi
            cursor.execute(
                """
                SELECT
                    COUNT(*),
                    COALESCE(
                        SUM(vote_weight),
                        0
                    )
                FROM votes
                WHERE proposal_id = %s
                AND option_id = %s
                """,
                (
                    proposal_id,
                    option_id
                )
            )


            vote_data = (
                cursor.fetchone()
            )


            simple_votes = (
                vote_data[0]
            )


            weighted_score = (
                vote_data[1]
            )


            total_votes += (
                simple_votes
            )


            total_weighted_score += (
                weighted_score
            )


            assigned_users = []


            

            if (
                vote_type ==
                "task_assignment"
            ):

                cursor.execute(
                    """
                    SELECT display_name
                    FROM votes
                    WHERE proposal_id = %s
                    AND option_id = %s
                    ORDER BY created_at
                    LIMIT 1
                    """,
                    (
                        proposal_id,
                        option_id
                    )
                )


                assigned_user = (
                    cursor.fetchone()
                )


                if (
                    assigned_user
                    and assigned_user[0]
                ):

                    assigned_users = [
                        assigned_user[0]
                    ]


            results.append(
                {
                    "option_id":
                        option_id,

                    "option_text":
                        option_text,

                    "simple_votes":
                        simple_votes,

                    "weighted_score":
                        weighted_score,

                    "assigned_users":
                        assigned_users,

                    "is_available":
                        (
                            len(
                                assigned_users
                            )
                            == 0
                        )
                }
            )


   

        for result in results:

            

            if (
                weighted_vote
                and
                vote_type !=
                "task_assignment"
            ):

                if (
                    total_weighted_score
                    > 0
                ):

                    percentage = (
                        result[
                            "weighted_score"
                        ]
                        /
                        total_weighted_score
                    ) * 100

                else:

                    percentage = 0


           

            else:

                if total_votes > 0:

                    percentage = (
                        result[
                            "simple_votes"
                        ]
                        /
                        total_votes
                    ) * 100

                else:

                    percentage = 0


            result[
                "percentage"
            ] = round(
                percentage,
                2
            )


       

        return {
            "status": "success",

            "proposal_id":
                proposal_id,

            "vote_type":
                vote_type,

            "visibility":
                visibility,

            "weighted_vote":
                weighted_vote,

            "total_votes":
                total_votes,

            "total_weighted_score":
                total_weighted_score,

            "results":
                results
        }


    except HTTPException:

        raise


    except Exception as error:

        print(
            "RESULTS ERROR:",
            error
        )


        return {
            "status": "error",
            "message": (
                "Could not load voting results."
            )
        }


    finally:

        cursor.close()

        connection.close()
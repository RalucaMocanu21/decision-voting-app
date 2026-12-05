from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status
)

from backend.database import get_connection
from backend.auth import get_current_user


router = APIRouter()




@router.get("/notifications")
def get_notifications(
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        user_id = current_user["id"]

        cursor.execute(
            """
            SELECT
                id,
                title,
                message,
                notification_type,
                related_id,
                is_read,
                created_at
            FROM notifications
            WHERE user_id = %s
            ORDER BY created_at DESC
            """,
            (
                user_id,
            )
        )

        notifications = (
            cursor.fetchall()
        )

        results = []

        for notification in notifications:

            results.append(
                {
                    "id":
                        notification[0],

                    "title":
                        notification[1],

                    "message":
                        notification[2],

                    "notification_type":
                        notification[3],

                    "related_id":
                        notification[4],

                    "is_read":
                        notification[5],

                    "created_at":
                        notification[6]
                }
            )

        return {
            "status": "success",
            "notifications": results
        }

    except Exception as error:

        print(
            "GET NOTIFICATIONS ERROR:",
            error
        )

        return {
            "status": "error",
            "message": (
                "Could not load notifications."
            ),
            "notifications": []
        }

    finally:

        cursor.close()
        connection.close()




@router.get(
    "/notifications/unread-count"
)
def get_unread_notification_count(
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        user_id = current_user["id"]

        cursor.execute(
            """
            SELECT COUNT(*)
            FROM notifications
            WHERE user_id = %s
            AND is_read = FALSE
            """,
            (
                user_id,
            )
        )

        unread_count = (
            cursor.fetchone()[0]
        )

        return {
            "status": "success",
            "count": unread_count
        }

    except Exception as error:

        print(
            "UNREAD COUNT ERROR:",
            error
        )

        return {
            "status": "error",
            "count": 0
        }

    finally:

        cursor.close()
        connection.close()




@router.put(
    "/notifications/{notification_id}/read"
)
def mark_notification_as_read(
    notification_id: int,
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        user_id = current_user["id"]

      

        cursor.execute(
            """
            SELECT id
            FROM notifications
            WHERE id = %s
            AND user_id = %s
            """,
            (
                notification_id,
                user_id
            )
        )

        notification = (
            cursor.fetchone()
        )

        if not notification:

            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=(
                    "Notification not found."
                )
            )

        

        cursor.execute(
            """
            UPDATE notifications
            SET is_read = TRUE
            WHERE id = %s
            AND user_id = %s
            """,
            (
                notification_id,
                user_id
            )
        )

        connection.commit()

        return {
            "status": "success",
            "message": (
                "Notification marked as read."
            )
        }

    except HTTPException:

        connection.rollback()
        raise

    except Exception as error:

        connection.rollback()

        print(
            "MARK NOTIFICATION READ ERROR:",
            error
        )

        return {
            "status": "error",
            "message": (
                "Could not update notification."
            )
        }

    finally:

        cursor.close()
        connection.close()




@router.put(
    "/notifications/read-all"
)
def mark_all_notifications_as_read(
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        user_id = current_user["id"]

        cursor.execute(
            """
            UPDATE notifications
            SET is_read = TRUE
            WHERE user_id = %s
            AND is_read = FALSE
            """,
            (
                user_id,
            )
        )

        updated_count = (
            cursor.rowcount
        )

        connection.commit()

        return {
            "status": "success",
            "message": (
                "All notifications marked as read."
            ),
            "updated_count":
                updated_count
        }

    except Exception as error:

        connection.rollback()

        print(
            "MARK ALL NOTIFICATIONS ERROR:",
            error
        )

        return {
            "status": "error",
            "message": (
                "Could not update notifications."
            )
        }

    finally:

        cursor.close()
        connection.close()




@router.delete(
    "/notifications/{notification_id}"
)
def delete_notification(
    notification_id: int,
    current_user: dict = Depends(
        get_current_user
    )
):

    connection = get_connection()
    cursor = connection.cursor()

    try:

        user_id = current_user["id"]

        

        cursor.execute(
            """
            SELECT id
            FROM notifications
            WHERE id = %s
            AND user_id = %s
            """,
            (
                notification_id,
                user_id
            )
        )

        notification = (
            cursor.fetchone()
        )

        if not notification:

            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=(
                    "Notification not found."
                )
            )

       

        cursor.execute(
            """
            DELETE FROM notifications
            WHERE id = %s
            AND user_id = %s
            """,
            (
                notification_id,
                user_id
            )
        )

        connection.commit()

        return {
            "status": "success",
            "message": (
                "Notification deleted successfully."
            )
        }

    except HTTPException:

        connection.rollback()
        raise

    except Exception as error:

        connection.rollback()

        print(
            "DELETE NOTIFICATION ERROR:",
            error
        )

        return {
            "status": "error",
            "message": (
                "Could not delete notification."
            )
        }

    finally:

        cursor.close()
        connection.close()
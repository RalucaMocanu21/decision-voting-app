from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.database import get_connection
from backend.auth import router as auth_router
from backend.users import router as users_router
from backend.proposals import router as proposals_router
from backend.votes import router as votes_router
from backend.contests import router as contests_router
from backend.suggestions import router as suggestions_router
from backend.notifications import router as notifications_router

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(users_router)
app.include_router(proposals_router)
app.include_router(votes_router)
app.include_router(contests_router)
app.include_router(suggestions_router)
app.include_router(notifications_router)


@app.get("/")
def home():
    return {"message": "Decision Voting App is running"}


@app.get("/test-db")
def test_db():
    try:
        connection = get_connection()

        cursor = connection.cursor()

        cursor.execute("SELECT version();")

        db_version = cursor.fetchone()

        cursor.close()
        connection.close()

        return {
            "status": "success",
            "database_version": db_version[0]
        }

    except Exception as e:
        return {
            "status": "error",
            "message": str(e)
        }
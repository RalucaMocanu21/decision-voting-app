import psycopg2

DB_NAME = "decision_voting_db"
DB_USER = "postgres"
DB_PASSWORD = " "
DB_HOST = "localhost"
DB_PORT = "5432"


def get_connection():
    connection = psycopg2.connect(
        dbname=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD,
        host=DB_HOST,
        port=DB_PORT
    )
    return connection
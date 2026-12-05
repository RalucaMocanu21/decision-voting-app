CREATE TABLE teams (
    id SERIAL PRIMARY KEY,
    team_name VARCHAR(100) UNIQUE NOT NULL
);




CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    role_name VARCHAR(50) UNIQUE NOT NULL,
    vote_weight INTEGER NOT NULL DEFAULT 1
);




CREATE TABLE users (
    id SERIAL PRIMARY KEY,

    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,

    password_hash TEXT,

    role_id INTEGER NOT NULL
        REFERENCES roles(id),

    team_id INTEGER NOT NULL
        REFERENCES teams(id),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);




CREATE TABLE proposals (
    id SERIAL PRIMARY KEY,

    title VARCHAR(255) NOT NULL,
    description TEXT,

    vote_type VARCHAR(50) NOT NULL,
    visibility VARCHAR(50) NOT NULL,

    weighted_vote BOOLEAN NOT NULL DEFAULT FALSE,

    minimum_votes INTEGER NOT NULL DEFAULT 1,

    status VARCHAR(50) NOT NULL DEFAULT 'proposed',

    created_by INTEGER NOT NULL
        REFERENCES users(id),

    team_id INTEGER NOT NULL
        REFERENCES teams(id),

    start_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    end_date TIMESTAMP NOT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CHECK (minimum_votes >= 1)
);




CREATE TABLE proposal_options (
    id SERIAL PRIMARY KEY,

    proposal_id INTEGER NOT NULL
        REFERENCES proposals(id)
        ON DELETE CASCADE,

    option_text VARCHAR(255) NOT NULL
);




CREATE TABLE votes (
    id SERIAL PRIMARY KEY,

    proposal_id INTEGER NOT NULL
        REFERENCES proposals(id)
        ON DELETE CASCADE,

    user_id INTEGER
        REFERENCES users(id)
        ON DELETE CASCADE,

    option_id INTEGER NOT NULL
        REFERENCES proposal_options(id)
        ON DELETE CASCADE,

    vote_weight INTEGER NOT NULL DEFAULT 1,

    is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,

    display_name VARCHAR(100),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(proposal_id, user_id)
);




CREATE TABLE anonymous_vote_tokens (
    id SERIAL PRIMARY KEY,

    proposal_id INTEGER NOT NULL
        REFERENCES proposals(id)
        ON DELETE CASCADE,

    user_id INTEGER NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    token_hash VARCHAR(64) NOT NULL UNIQUE,

    used BOOLEAN NOT NULL DEFAULT FALSE,

    UNIQUE(proposal_id, user_id)
);




CREATE TABLE contestations (
    id SERIAL PRIMARY KEY,

    proposal_id INTEGER NOT NULL
        REFERENCES proposals(id)
        ON DELETE CASCADE,

    
    user_id INTEGER
        REFERENCES users(id)
        ON DELETE CASCADE,

    reason TEXT NOT NULL,

    is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(proposal_id, user_id)
);




CREATE TABLE anonymous_contestation_tokens (
    id SERIAL PRIMARY KEY,

    proposal_id INTEGER NOT NULL
        REFERENCES proposals(id)
        ON DELETE CASCADE,

    user_id INTEGER NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    
    token VARCHAR(64) NOT NULL UNIQUE,

    used BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(proposal_id, user_id)
);




CREATE TABLE decision_history (
    id SERIAL PRIMARY KEY,

    proposal_id INTEGER NOT NULL
        REFERENCES proposals(id)
        ON DELETE CASCADE,

    old_status VARCHAR(50),
    new_status VARCHAR(50),

    
    changed_by INTEGER
        REFERENCES users(id)
        ON DELETE SET NULL,

    comment TEXT,

    changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);




CREATE TABLE proposal_suggestions (
    id SERIAL PRIMARY KEY,

    sender_id INTEGER NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    team_id INTEGER NOT NULL
        REFERENCES teams(id)
        ON DELETE CASCADE,

    title VARCHAR(200) NOT NULL,

    message TEXT NOT NULL,

    status VARCHAR(30) NOT NULL
        DEFAULT 'pending',

    created_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
);




CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,

    user_id INTEGER NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    title VARCHAR(200) NOT NULL,

    message TEXT NOT NULL,

    notification_type VARCHAR(50),

    related_id INTEGER,

    is_read BOOLEAN NOT NULL
        DEFAULT FALSE,

    created_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
);




CREATE TABLE password_reset_tokens (
    id SERIAL PRIMARY KEY,

    user_id INTEGER NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    token_hash TEXT NOT NULL UNIQUE,

    expires_at TIMESTAMP NOT NULL,

    used BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
);
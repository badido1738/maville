-- Table utilisateurs
CREATE TABLE utilisateurs (
    id SERIAL PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    mot_de_passe VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('agent', 'signaleur')),
    created_at TIMESTAMP DEFAULT NOW()
);

-- Table signalements (faits par les signaleurs)
CREATE TABLE signalements (
    id SERIAL PRIMARY KEY,
    utilisateur_id INT REFERENCES utilisateurs(id) ON DELETE CASCADE,
    type_infraction VARCHAR(100) NOT NULL,
    description TEXT,
    latitude NUMERIC(9,6),
    longitude NUMERIC(9,6),
    statut VARCHAR(50) DEFAULT 'soumis',
    created_at TIMESTAMP DEFAULT NOW()
);

-- Table rapports (faits par les agents sur les signalements)
CREATE TABLE rapports (
    id SERIAL PRIMARY KEY,
    signalement_id INT REFERENCES signalements(id) ON DELETE CASCADE,
    agent_id INT REFERENCES utilisateurs(id) ON DELETE SET NULL,
    contenu TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Table commentaires (sur signalements ou rapports)
CREATE TABLE commentaires (
    id SERIAL PRIMARY KEY,
    utilisateur_id INT REFERENCES utilisateurs(id) ON DELETE SET NULL,
    signalement_id INT REFERENCES signalements(id) ON DELETE CASCADE,
    rapport_id INT REFERENCES rapports(id) ON DELETE CASCADE,
    contenu TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Table notifications
CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    utilisateur_id INT REFERENCES utilisateurs(id) ON DELETE CASCADE,
    signalement_id INT REFERENCES signalements(id) ON DELETE SET NULL,
    rapport_id INT REFERENCES rapports(id) ON DELETE SET NULL,
    type VARCHAR(50),
    message TEXT NOT NULL,
    lue BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE signalements
DROP COLUMN IF EXISTS latitude,
DROP COLUMN IF EXISTS longitude;

ALTER TABLE signalements
ADD COLUMN location GEOGRAPHY(POINT, 4326);

CREATE INDEX idx_signalements_location
ON signalements
USING GIST(location);


ALTER TABLE commentaires DROP COLUMN signalement_id;
ALTER TABLE commentaires DROP COLUMN rapport_id;

ALTER TABLE commentaires ADD COLUMN note INTEGER CHECK (note >= 1 AND note <= 5) NOT NULL DEFAULT 5;
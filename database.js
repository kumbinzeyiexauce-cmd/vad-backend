const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

// Crée ou ouvre le fichier de base de données
const db = new sqlite3.Database(path.join(__dirname, 'vad_database.sqlite'), (err) => {
    if (err) {
        console.error('Erreur lors de l\'ouverture de la base de données', err.message);
    } else {
        console.log('✅ Connecté à la base de données SQLite.');
        initialiserTables();
    }
});

function initialiserTables() {
    // Table des utilisateurs
    db.run(`CREATE TABLE IF NOT EXISTS utilisateurs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        identifiant TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        nom TEXT NOT NULL,
        postNom TEXT NOT NULL,
        prenom TEXT NOT NULL,
        gmail TEXT NOT NULL,
        code TEXT NOT NULL,
        photo TEXT,
        role TEXT DEFAULT 'vendeur',
        dateCreation DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Table des historiques de calculs
    db.run(`CREATE TABLE IF NOT EXISTS historiques (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        utilisateur_id INTEGER NOT NULL,
        mois TEXT NOT NULL,
        objectif INTEGER NOT NULL,
        total REAL NOT NULL,
        date TEXT NOT NULL,
        FOREIGN KEY(utilisateur_id) REFERENCES utilisateurs(id)
    )`);
    
    // Table des paramètres globaux
    db.run(`CREATE TABLE IF NOT EXISTS parametres (
        cle TEXT PRIMARY KEY,
        valeur TEXT NOT NULL
    )`);

    // Insérer l'admin par défaut s'il n'existe pas
    db.get(`SELECT * FROM utilisateurs WHERE identifiant = 'kumbi.nzey'`, (err, row) => {
        if (!row) {
            const hash = bcrypt.hashSync('14743', 10);
            db.run(`INSERT INTO utilisateurs (identifiant, password, nom, postNom, prenom, gmail, code, role) 
                    VALUES ('kumbi.nzey', ?, 'Kumbi', 'Nzey', 'Exauce', 'kumbinzeyi@gmail.com', '14743', 'admin')`, [hash]);
            console.log('👑 Compte admin par défaut créé (kumbi.nzey / 14743)');
        } else {
            console.log('ℹ️ Compte admin déjà existant.');
        }
    });
}

module.exports = db;
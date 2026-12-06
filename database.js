const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Connexion à la base de données (le fichier sera créé automatiquement s'il n'existe pas)
const db = new sqlite3.Database(path.join(__dirname, 'vad_database.sqlite'), (err) => {
    if (err) {
        console.error('❌ Erreur de connexion à SQLite :', err.message);
    } else {
        console.log('✅ Connecté à la base de données SQLite.');
    }
});

// Création des tables au démarrage
db.serialize(() => {
    // 1. Table des utilisateurs (VAD et Admin)
    db.run(`CREATE TABLE IF NOT EXISTS utilisateurs (
        id INTEGER PRIMARY KEY AUTOINCREMENT, 
        identifiant TEXT UNIQUE, 
        password TEXT, 
        nom TEXT, 
        postNom TEXT, 
        prenom TEXT, 
        gmail TEXT, 
        code TEXT, 
        role TEXT DEFAULT 'vendeur', 
        photo TEXT
    )`);

    // 2. Table de l'historique (Bordereaux clôturés)
    db.run(`CREATE TABLE IF NOT EXISTS historiques (
        id INTEGER PRIMARY KEY AUTOINCREMENT, 
        utilisateur_id INTEGER, 
        mois TEXT, 
        objectif INTEGER, 
        total REAL, 
        date TEXT, 
        details_json TEXT
    )`);

    // 3. Table du brouillon (Suivi journalier, avant clôture)
    db.run(`CREATE TABLE IF NOT EXISTS brouillon (
        id INTEGER PRIMARY KEY AUTOINCREMENT, 
        utilisateur_id INTEGER, 
        mois TEXT, 
        jour INTEGER, 
        data TEXT, 
        UNIQUE(utilisateur_id, mois, jour)
    )`);

    // 4. Table des paramètres (Pour les prix et taux modifiables par l'admin)
    db.run(`CREATE TABLE IF NOT EXISTS parametres (
        cle TEXT PRIMARY KEY, 
        valeur TEXT
    )`);
});

module.exports = db;

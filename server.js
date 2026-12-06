const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const db = new sqlite3.Database(path.join(__dirname, 'vad_database.sqlite'));

db.serialize(() => {
    // 1. Table utilisateurs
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

    // 2. Table historiques (avec details_json)
    db.run(`CREATE TABLE IF NOT EXISTS historiques (
        id INTEGER PRIMARY KEY AUTOINCREMENT, 
        utilisateur_id INTEGER, 
        mois TEXT, 
        objectif INTEGER, 
        total REAL, 
        date TEXT, 
        details_json TEXT
    )`);

    // 3. Table brouillon (NOUVELLE - Indispensable pour le suivi)
    db.run(`CREATE TABLE IF NOT EXISTS brouillon (
        id INTEGER PRIMARY KEY AUTOINCREMENT, 
        utilisateur_id INTEGER, 
        mois TEXT, 
        jour INTEGER, 
        data TEXT, 
        UNIQUE(utilisateur_id, mois, jour)
    )`);

    // 4. Table parametres
    db.run(`CREATE TABLE IF NOT EXISTS parametres (
        cle TEXT PRIMARY KEY, 
        valeur TEXT
    )`);
});

module.exports = db;

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET_KEY = process.env.JWT_SECRET || 'ma_cle_secrete_canal_2026';

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Permet d'afficher le site web
app.use(express.static(path.join(__dirname, '../')));

// Middleware de sécurité
function verifierToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Accès non autorisé.' });

    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (err) return res.status(403).json({ error: 'Token invalide ou expiré.' });
        req.user = user;
        next();
    });
}

// ==========================================
// ROUTES AUTHENTIFICATION
// ==========================================

app.post('/api/register', async (req, res) => {
    try {
        const { nom, postNom, prenom, gmail, identifiant, password, code } = req.body;
        if (!identifiant || !password) return res.status(400).json({ error: 'Identifiant et mot de passe requis.' });

        db.get(`SELECT * FROM utilisateurs WHERE identifiant = ?`, [identifiant], async (err, row) => {
            if (row) return res.status(400).json({ error: 'Cet identifiant est déjà utilisé.' });
            const hash = await bcrypt.hash(password, 10);
            
            db.run(`INSERT INTO utilisateurs (identifiant, password, nom, postNom, prenom, gmail, code) VALUES (?, ?, ?, ?, ?, ?, ?)`, 
                [identifiant, hash, nom, postNom, prenom, gmail, code], 
                function(err) {
                    if (err) return res.status(500).json({ error: 'Erreur lors de la création.' });
                    const token = jwt.sign({ id: this.lastID, identifiant, role: 'vendeur' }, SECRET_KEY, { expiresIn: '7d' });
                    res.status(201).json({ message: 'Compte créé', token, identifiant });
                });
        });
    } catch (error) { res.status(500).json({ error: 'Erreur serveur.' }); }
});

app.post('/api/login', (req, res) => {
    const { identifiant, password } = req.body;
    db.get(`SELECT * FROM utilisateurs WHERE identifiant = ?`, [identifiant], async (err, user) => {
        if (!user) return res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });
        const match = await bcrypt.compare(password, user.password);
        if (!match) return res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });

        const token = jwt.sign({ id: user.id, identifiant: user.identifiant, role: user.role }, SECRET_KEY, { expiresIn: '7d' });
        delete user.password;
        res.json({ message: 'Connexion réussie', token, user });
    });
});

// ==========================================
// ROUTES HISTORIQUE
// ==========================================

app.post('/api/historique', verifierToken, (req, res) => {
    const { mois, objectif, total, date, details } = req.body;
    db.run(`INSERT INTO historiques (utilisateur_id, mois, objectif, total, date, details_json) VALUES (?, ?, ?, ?, ?, ?)`,
        [req.user.id, mois, objectif, total, date, JSON.stringify(details || {})],
        function(err) {
            if (err) return res.status(500).json({ error: 'Erreur lors de la sauvegarde.' });
            res.status(201).json({ id: this.lastID, message: 'Calcul sauvegardé.' });
        });
});

app.get('/api/historique', verifierToken, (req, res) => {
    db.all(`SELECT * FROM historiques WHERE utilisateur_id = ? ORDER BY id DESC`, [req.user.id], (err, rows) => {
        if (err) return res.status(500).json({ error: 'Erreur serveur.' });
        res.json(rows);
    });
});

app.get('/api/historique/:id', verifierToken, (req, res) => {
    db.get(`SELECT * FROM historiques WHERE id = ? AND utilisateur_id = ?`, [req.params.id, req.user.id], (err, row) => {
        if (err) return res.status(500).json({ error: 'Erreur serveur.' });
        if (!row) return res.status(404).json({ error: 'Bordereau introuvable.' });
        res.json(row);
    });
});

app.delete('/api/historique/:id', verifierToken, (req, res) => {
    const calculId = req.params.id;
    db.run(`DELETE FROM historiques WHERE id = ? AND utilisateur_id = ?`, [calculId, req.user.id], function(err) {
        if (err) return res.status(500).json({ error: 'Erreur lors de la suppression.' });
        if (this.changes === 0) return res.status(404).json({ error: 'Calcul introuvable.' });
        res.json({ message: 'Calcul supprimé avec succès.' });
    });
});

// ==========================================
// ROUTES BROUILLON (Suivi Journalier & Clôture)
// ==========================================

app.get('/api/brouillon/:mois', verifierToken, (req, res) => {
    db.all(`SELECT * FROM brouillon WHERE utilisateur_id = ? AND mois = ?`, [req.user.id, req.params.mois], (err, rows) => {
        if (err) return res.status(500).json({ error: 'Erreur serveur.' });
        res.json(rows);
    });
});

app.post('/api/brouillon/jour', verifierToken, (req, res) => {
    const { mois, jour, data } = req.body;
    db.run(`INSERT INTO brouillon (utilisateur_id, mois, jour, data) VALUES (?, ?, ?, ?) 
            ON CONFLICT(utilisateur_id, mois, jour) DO UPDATE SET data = excluded.data`,
        [req.user.id, mois, jour, JSON.stringify(data)],
        function(err) {
            if (err) return res.status(500).json({ error: 'Erreur lors de la sauvegarde du jour.' });
            res.json({ message: 'Jour sauvegardé.' });
        });
});

app.delete('/api/brouillon/jour/:mois/:jour', verifierToken, (req, res) => {
    db.run(`DELETE FROM brouillon WHERE utilisateur_id = ? AND mois = ? AND jour = ?`, [req.user.id, req.params.mois, req.params.jour], function(err) {
        if (err) return res.status(500).json({ error: 'Erreur lors de la suppression.' });
        res.json({ message: 'Jour supprimé.' });
    });
});

app.post('/api/brouillon/cloturer', verifierToken, (req, res) => {
    const { mois, objectif, total, details } = req.body;
    db.run(`INSERT INTO historiques (utilisateur_id, mois, objectif, total, date, details_json) VALUES (?, ?, ?, ?, ?, ?)`,
        [req.user.id, mois, objectif, total, new Date().toISOString(), JSON.stringify(details)],
        function(err) {
            if (err) return res.status(500).json({ error: 'Erreur lors de la clôture.' });
            
            // On supprime le brouillon du mois une fois clôturé
            db.run(`DELETE FROM brouillon WHERE utilisateur_id = ? AND mois = ?`, [req.user.id, mois]);
            
            res.json({ message: 'Mois clôturé avec succès.' });
        });
});

// ==========================================
// ROUTES PROFIL & ADMIN
// ==========================================

app.put('/api/profil/photo', verifierToken, (req, res) => {
    const { photo } = req.body;
    db.run(`UPDATE utilisateurs SET photo = ? WHERE id = ?`, [photo, req.user.id], function(err) {
        if (err) return res.status(500).json({ error: 'Erreur lors de la sauvegarde.' });
        res.json({ message: 'Photo mise à jour.' });
    });
});

app.post('/api/parametres', verifierToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Accès refusé.' });
    const { valeur } = req.body;
    db.run(`INSERT OR REPLACE INTO parametres (cle, valeur) VALUES ('config_vad', ?)`, [valeur], function(err) {
        if (err) return res.status(500).json({ error: 'Erreur sauvegarde paramètres.' });
        res.json({ message: 'Paramètres enregistrés.' });
    });
});

app.get('/api/parametres', (req, res) => {
    db.get(`SELECT valeur FROM parametres WHERE cle = 'config_vad'`, (err, row) => {
        if (err) return res.status(500).json({ error: 'Erreur serveur.' });
        res.json(row ? JSON.parse(row.valeur) : null);
    });
});

// ==========================================
// 🛠️ ROUTE DE TEST API & 404 (TOUT À LA FIN)
// ==========================================

app.get('/api', (req, res) => {
    res.json({ status: "OK", message: "L'API VAD est en ligne !" });
});

app.use((req, res) => {
    res.status(404).json({ error: "Route non trouvée sur le serveur." });
});

app.listen(PORT, () => {
    console.log(`🚀 Serveur VAD démarré sur http://localhost:${PORT}`);
});

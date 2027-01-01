import { Component } from 'react';

/**
 * Filet de sécurité : sans lui, la moindre erreur de rendu en production fait
 * démonter tout l'arbre React par React lui-même → page noire muette.
 * Ici on affiche un écran lisible avec le détail (utile pour un rapport de bug)
 * et un bouton qui recharge.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // trace complète dans la console pour le diagnostic
    console.error('[ORION] erreur de rendu :', error, info?.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="crash-screen" role="alert">
        <div className="crash-card">
          <span className="crash-eyebrow">Erreur d’affichage</span>
          <h1>La page n’a pas pu s’afficher</h1>
          <p>
            Un composant a planté pendant le rendu. Le détail technique est copié ci-dessous :
            envoie-le moi et je corrige.
          </p>
          <pre className="crash-detail">{String(error?.message || error)}</pre>
          <div className="crash-actions">
            <button className="btn btn-primary" onClick={() => window.location.reload()}>
              Recharger la page
            </button>
            <a className="btn btn-ghost" href="./">Retour à l’accueil</a>
          </div>
        </div>
      </div>
    );
  }
}

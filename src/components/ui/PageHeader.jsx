import heroBackground from '../../assets/backgrounds/background-dark-01.webp';

/** Masthead compartilhado pela operação física e pelo catálogo piloto. */
export default function PageHeader({ eyebrow, title, description, children }) {
  return (
    <header className="page-header" style={{ backgroundImage: `url(${heroBackground})` }}>
      <div className="page-header-shade" aria-hidden="true" />
      <div className="page-header-copy">
        <p className="page-header-eyebrow">{eyebrow}</p>
        <h1 className="page-header-title font-display font-medium">{title}</h1>
        <p className="page-header-description">{description}</p>
      </div>
      {children && <div className="page-header-context">{children}</div>}
    </header>
  );
}

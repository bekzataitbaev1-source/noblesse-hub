export function NoblesseLogo({ text = 'NOBLESSE' }) {
  return (
    <div className="logo-lockup" aria-label={text}>
      <div className="wordmark-wrap">
        <h1 className="noblesse-wordmark-text">{text}</h1>
        <div className="wordmark-under" aria-hidden="true">
          <span className="under-rule" />
          <span className="under-rule right" />
        </div>
      </div>
    </div>
  );
}

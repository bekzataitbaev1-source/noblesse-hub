export function AmbientBackground() {
  const photos = [
    '/diary/img.30089.38fe828a8e932e8a9da2b63b0cc78a75.jpg',
    '/diary/img.30091.38fe828a8e932e8a9da2b63b0cc78a75.jpg',
    '/diary/img.37766.ea3c5bee33e06d06adc9ac2b8f45f2a6.jpg',
    '/diary/img.16832.b8462b118886d97f452a0249ae8fbc78.jpg',
  ];
  return (
    <div className="ambient" aria-hidden="true">
      <div className="scene-stack">
        {photos.map((src, i) => (
          <div key={src} className={`scene-slide ${i === 0 ? 'active' : ''}`}>
            <img src={src} alt="" className="scene-image" loading={i === 0 ? 'eager' : 'lazy'} decoding="async" draggable="false" />
          </div>
        ))}
      </div>
      <div className="ambient-vignette" />
      <div className="ambient-noise" />
      <div className="ambient-blood" />
    </div>
  );
}

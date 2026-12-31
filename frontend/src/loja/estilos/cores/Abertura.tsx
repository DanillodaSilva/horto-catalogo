/** Cinco cortinas redondas, uma sobre a outra, que encolhem até o disco da primeira tela. */
export function Abertura() {
  return (
    <div className="cores-abertura">
      {['#ff8a1f', '#f0ead9', '#c4122f', '#2f3fb4', '#f7a1b8'].map((cor) => (
        <i key={cor} style={{ background: cor }} />
      ))}
    </div>
  )
}

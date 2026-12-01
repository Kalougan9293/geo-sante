export default function Bientot({ titre, texte }: { titre: string; texte: string }) {
  return (
    <div className="bientot-page">
      <div className="entete"><div><h1>{titre}</h1></div></div>
      <div className="carte">
        <h2>Bientôt</h2>
        <p>{texte}</p>
      </div>
    </div>
  );
}

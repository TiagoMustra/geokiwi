const categoryArt = {
  paises: ['M2 2h2v16H2zM4 3h7v1h6v9h-6v-1H4V10h7v1h4V6h-5V5H4zM1 17h6v1H1z','M4 5h6v1h5v5h-4v-1H4z'],
  capitais: ['M1 17h18v1H1zM2 17V9h5v2H4v6zM7 17V5h2V2h2v3h2v12h-2V7H9v10zM13 8h4v2h1v7h-2v-7h-3z','M4 12h2v2H4zM4 15h2v1H4zM9 8h2v2H9zM9 11h2v2H9zM9 14h2v2H9zM13 11h2v2h-2zM13 14h2v2h-2z'],
  regionais: ['M1 5h2v12H1zM3 4h2v2H3zM5 3h3v2H5zM8 4h2v2H8zM10 5h3v2h-3zM13 4h2v2h-2zM15 3h4v13h-2V5h-2zM3 15h2v2H3zM5 14h3v2H5zM8 15h2v2H8zM10 16h3v2h-3zM13 15h2v2h-2zM15 14h2v2h-2z','M6 5h2v9H6zM11 7h2v9h-2zM3 6h2v9H3zM5 5h1v9H5zM13 6h2v9h-2zM15 5h2v9h-2z'],
  desafios: ['M4 5h12v2H4zM2 7h2v4H2zM1 11h2v5H1zM3 15h2v2H3zM5 13h2v2H5zM7 12h6v2H7zM13 13h2v2h-2zM15 15h2v2h-2zM17 11h2v5h-2zM16 7h2v4h-2zM5 8h2v4H5zM4 9h4v2H4zM12 10h2v2h-2zM14 8h2v2h-2z','M4 7h12v1H4zM8 8h4v4H8zM3 11h1v4H3zM16 11h1v4h-1zM9 3h2v2H9z'],
};

export default function CategoryIcon({ id }) {
  const [outline, shade] = categoryArt[id];
  return <svg className="category-symbol" aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" shapeRendering="crispEdges">
    <path d={outline}/>
    <path opacity=".42" d={shade}/>
  </svg>;
}

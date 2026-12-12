export default function MapSources({ osmOnly = false }: { osmOnly?: boolean }) {
  return (
    <span dir="ltr" className="inline-block text-xs leading-5 [&_a]:underline">
      {!osmOnly && <>© <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> · </>}
      © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>
    </span>
  );
}

/**
 * Exporta una lista de objetos a un archivo CSV y dispara su descarga en el
 * navegador. El CSV se abre nativo en Excel (incluye BOM UTF-8 para que los
 * acentos/ñ se vean bien), sin necesidad de generar un .xlsx real.
 *
 * @param {string} nombreArchivo - nombre del archivo a descargar, con extensión (ej: "cheques.csv")
 * @param {{header: string, key: string}[]} columnas - columnas a incluir, en orden
 * @param {object[]} filas - los datos; cada fila es un objeto con las keys indicadas en `columnas`
 */
export function exportarCSV(nombreArchivo, columnas, filas) {
  const escaparCelda = (valor) => {
    const texto = valor === null || valor === undefined ? '' : String(valor);
    if (/[",\n]/.test(texto)) {
      return `"${texto.replace(/"/g, '""')}"`;
    }
    return texto;
  };

  const encabezado = columnas.map((c) => escaparCelda(c.header)).join(',');
  const lineas = filas.map((fila) =>
    columnas.map((c) => escaparCelda(fila[c.key])).join(',')
  );
  const contenido = [encabezado, ...lineas].join('\n');

  // El BOM (\uFEFF) al principio es necesario para que Excel detecte UTF-8
  // y muestre bien los acentos; sin esto, se ven caracteres raros.
  const blob = new Blob(['\uFEFF' + contenido], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = nombreArchivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

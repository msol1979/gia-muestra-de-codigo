import { useState, useEffect } from 'react';
import { Pencil, Plus, Paperclip } from 'lucide-react';
import { Link } from 'react-router-dom';
import PaginadorTabla from '../../../components/common/PaginadorTabla';
import { FilterBar, FilterField, FilterTotal } from '../../../components/common/FilterBar';
import Toast from '../../../components/common/Toast';
import useAviso from '../../../hooks/useAviso';
import DocumentacionForm from '../components/DocumentacionForm';
import { documentacionApi } from '../../../api/documentacionApi';
import { inventarioApi } from '../../../api/inventarioApi';
import { useAuth } from '../../../context/AuthContext';
import { puedeAdministrar } from '../../../utils/roles';
import { etiquetaTipoDocumento } from '../etiquetas';
import '../documentacion.css';

const ESTADOS_DOCUMENTO = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'recibido', label: 'Recibido' },
  { value: 'en_tramite', label: 'En Trámite' },
  { value: 'completado', label: 'Completado' },
];

const ORDEN_TIPOS = [
  '08', 'Titulo', 'Cedula', 'Informe de Dominio', 'Informe de Multas',
  'Patentes', 'Verificacion', 'F12', 'VTV', 'Prenda', 'Manuales',
  'Duplicados de Llave',
];

// Texto legible del motivo por el que a un vehículo le falta un documento (RN-18).
const etiquetaMotivo = (motivo) => {
  if (motivo === 'no_iniciado') return 'No iniciado';
  if (motivo === 'vencido') return 'Vencido';
  const estado = ESTADOS_DOCUMENTO.find((e) => e.value === motivo);
  return estado ? estado.label : motivo;
};

function DocumentacionPage() {
  const { user } = useAuth();
  // RF02: el vendedor solo consulta; cargar y modificar es de Administrativo o superior.
  const puedeModificar = puedeAdministrar(user);
  const columnasFijas = puedeModificar ? 5 : 4;
  const { aviso, mostrarAviso, cerrarAviso } = useAviso();

  const [busqueda, setBusqueda] = useState('');
  const [sucursalFiltro, setSucursalFiltro] = useState('');
  const [vehiculos, setVehiculos] = useState([]);
  const [tiposDocumento, setTiposDocumento] = useState([]);
  const [documentos, setDocumentos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [estadosVehiculo, setEstadosVehiculo] = useState({});

  const [paginaActual, setPaginaActual] = useState(1);
  // Ventana de alta y edición. Con documentoId edita ese documento; con vehículo y tipo se abre preelegida.
  const [formulario, setFormulario] = useState({ abierto: false, documentoId: null, vehiculoId: '', tipoId: '' });
  const [vehiculosPorPagina, setVehiculosPorPagina] = useState(10);

  const cargarTodo = async () => {
    try {
      setCargando(true);
      const [dataVehiculos, dataTipos, dataDocumentos] = await Promise.all([
        inventarioApi.getTodosLosVehiculos(),
        documentacionApi.getTiposDocumento(),
        documentacionApi.getDocumentos(),
      ]);
      setVehiculos(dataVehiculos.results || dataVehiculos);
      setTiposDocumento(dataTipos.results || dataTipos);
      setDocumentos(dataDocumentos.results || dataDocumentos);
    } catch (error) {
      console.error('Error al traer la documentación del servidor:', error);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarTodo();
  }, []);

  const abrirFormulario = ({ documentoId = null, vehiculoId = '', tipoId = '' } = {}) =>
    setFormulario({ abierto: true, documentoId, vehiculoId, tipoId });
  const cerrarFormulario = () => setFormulario({ abierto: false, documentoId: null, vehiculoId: '', tipoId: '' });
  const alGuardar = () => {
    cerrarFormulario();
    cargarTodo();
    mostrarAviso('success', 'El documento fue guardado correctamente.', 'Documentación actualizada');
  };

  const tiposOrdenados = [...tiposDocumento].sort((a, b) => {
    const iA = ORDEN_TIPOS.indexOf(a.nombre);
    const iB = ORDEN_TIPOS.indexOf(b.nombre);
    if (iA === -1 && iB === -1) return 0;
    if (iA === -1) return 1;
    if (iB === -1) return -1;
    return iA - iB;
  });

  const mapaDocumentos = {};
  documentos.forEach((doc) => {
    const clave = `${doc.vehiculo}-${doc.tipo_documento}`;
    if (!mapaDocumentos[clave]) {
      mapaDocumentos[clave] = doc;
    }
  });

  const normalizarTexto = (texto) => {
    if (!texto) return '';
    return texto.toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  };

  // La API ya acota a la sucursal del usuario; este selector permite además
  // filtrar el padrón visible (útil sobre todo para Superadministrador).
  const sucursalesDisponibles = [
    ...new Map(
      vehiculos
        .filter((v) => v.sucursal != null)
        .map((v) => [
          String(v.sucursal),
          { id: v.sucursal, nombre: v.sucursal_nombre || `Sucursal ${v.sucursal}` },
        ])
    ).values(),
  ].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  const vehiculosPorSucursal = sucursalFiltro
    ? vehiculos.filter((v) => String(v.sucursal) === String(sucursalFiltro))
    : vehiculos;

  const vehiculosFiltrados = busqueda
    ? vehiculosPorSucursal.filter((v) => {
        const texto = normalizarTexto(busqueda);
        return (
          normalizarTexto(v.patente).includes(texto) ||
          normalizarTexto(v.vin).includes(texto) ||
          normalizarTexto(v.marca_nombre).includes(texto) ||
          normalizarTexto(v.modelo_nombre).includes(texto)
        );
      })
    : vehiculosPorSucursal;

  const indiceUltimo = paginaActual * vehiculosPorPagina;
  const indicePrimero = indiceUltimo - vehiculosPorPagina;
  const vehiculosDeLaPagina = vehiculosFiltrados.slice(indicePrimero, indiceUltimo);
  const totalPaginas = Math.ceil(vehiculosFiltrados.length / vehiculosPorPagina);

  const cambiarTamanoPagina = (nuevoTamano) => {
    setVehiculosPorPagina(nuevoTamano);
    setPaginaActual(1);
  };

  // RF08 / RN-18: estado Completa/Incompleta de los vehículos de la página actual,
  // consultado en una sola llamada. Se vuelve a pedir cuando cambia la página o
  // cuando cambia algún documento (por ejemplo, al cambiar un estado en la matriz).
  const idsPagina = vehiculosDeLaPagina.map((v) => v.id).join(',');

  useEffect(() => {
    if (cargando || !idsPagina) return undefined;
    let cancelado = false;
    documentacionApi
      .getEstadoVehiculos(idsPagina)
      .then((data) => {
        if (cancelado) return;
        const mapa = {};
        data.forEach((estado) => {
          mapa[estado.vehiculo_id] = estado;
        });
        setEstadosVehiculo(mapa);
      })
      .catch((error) => {
        console.error('Error al traer el estado de la documentación:', error);
      });
    return () => {
      cancelado = true;
    };
  }, [idsPagina, documentos, cargando]);

  const handleCambiarEstado = async (documento, nuevoEstado) => {
    try {
      await documentacionApi.updateDocumento(documento.id, { estado_documento: nuevoEstado });
      setDocumentos((prev) =>
        prev.map((d) => (d.id === documento.id ? { ...d, estado_documento: nuevoEstado } : d))
      );
    } catch (error) {
      console.error('Error al actualizar el estado:', error);
      const detalle = error.response?.data ? JSON.stringify(error.response.data) : 'Error desconocido.';
      mostrarAviso('danger', `No se pudo actualizar el estado: ${detalle}`, 'Error al actualizar');
    }
  };

  const renderEstadoVehiculo = (vehiculo) => {
    const estado = estadosVehiculo[vehiculo.id];

    if (!estado) {
      return <span className="text-muted">...</span>;
    }

    if (estado.documentacion_completa) {
      return <span className="badge badge-estado badge-aprobado">Completa</span>;
    }

    const detalle = estado.documentos_faltantes
      .map((falta) => `${etiquetaTipoDocumento(falta.tipo_documento)}: ${etiquetaMotivo(falta.motivo)}`)
      .join('\n');

    return (
      <span
        className="badge badge-estado badge-rechazado doc-help"
        title={`Falta completar:\n${detalle}`}
      >
        Incompleta ({estado.cantidad_faltantes})
      </span>
    );
  };

  const renderCelda = (vehiculo, tipo) => {
    const documento = mapaDocumentos[`${vehiculo.id}-${tipo.id}`];

    if (!puedeModificar) {
      if (!documento) {
        return <span className="text-muted" title={`${etiquetaTipoDocumento(tipo.nombre)}: no cargado`}>—</span>;
      }
      const estado = ESTADOS_DOCUMENTO.find((e) => e.value === documento.estado_documento);
      return (
        <span className={`badge badge-estado doc-estado doc-estado--${documento.estado_documento}`}>
          {estado ? estado.label : documento.estado_documento}
        </span>
      );
    }

    if (!documento) {
      return (
        <button
          type="button"
          className="doc-add-btn"
          title={`Cargar ${etiquetaTipoDocumento(tipo.nombre)}`}
          onClick={() => abrirFormulario({ vehiculoId: vehiculo.id, tipoId: tipo.id })}
        >
          <Plus size={14} />
        </button>
      );
    }

    const indiceActual = ESTADOS_DOCUMENTO.findIndex((e) => e.value === documento.estado_documento);
    const opciones = ESTADOS_DOCUMENTO.slice(indiceActual);

    return (
      <div className="d-flex align-items-center justify-content-center gap-1">
        <select
          className={`form-select form-select-sm fw-bold text-center border-0 doc-estado-select doc-estado-select--${documento.estado_documento}`}
          value={documento.estado_documento}
          onChange={(e) => handleCambiarEstado(documento, e.target.value)}
        >
          {opciones.map((op) => (
            <option key={op.value} value={op.value}>
              {op.label}
            </option>
          ))}
        </select>
        {documento.archivo_pdf && (
          <a
            href={documento.archivo_pdf}
            target="_blank"
            rel="noopener noreferrer"
            className="icono-celda"
            title="Ver PDF cargado"
          >
            <Paperclip size={16} />
          </a>
        )}
        <button
          type="button"
          className="icono-celda border-0 bg-transparent p-0"
          title="Editar documento completo"
          onClick={() => abrirFormulario({ documentoId: documento.id })}
        >
          <Pencil size={16} />
        </button>
      </div>
    );
  };

  return (
    <div className="container-fluid page-container">
      <Toast aviso={aviso} onClose={cerrarAviso} />

      <div className="page-header">
        <div>
          <h2 className="page-title">Documentación de Vehículos</h2>
          <p className="page-subtitle">Seguimiento de los documentos de cada vehículo y de su gestoría.</p>
        </div>
        {puedeModificar && (
          <div className="d-flex gap-2">
            <Link to="/documentacion/gestores" className="btn btn-outline-secondary">
              <i className="bi bi-people me-2"></i>
              Gestores
            </Link>
            <button type="button" className="btn btn-create" onClick={() => abrirFormulario()}>
              <i className="bi bi-file-earmark-plus me-2"></i>
              Agregar Documento
            </button>
          </div>
        )}
      </div>

      <FilterBar>
        <FilterField grow>
          <div className="input-group input-search">
            <span className="input-group-text">
              <i className="bi bi-search text-muted"></i>
            </span>
            <input
              type="text"
              className="form-control"
              placeholder="Buscar por patente, VIN, marca o modelo..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
        </FilterField>
        <FilterField label="Sucursal" htmlFor="documentacion-sucursal">
          <select
            id="documentacion-sucursal"
            className="form-select"
            value={sucursalFiltro}
            onChange={(e) => {
              setSucursalFiltro(e.target.value);
              setPaginaActual(1);
            }}
          >
            <option value="">Todas las sucursales</option>
            {sucursalesDisponibles.map((sucursal) => (
              <option key={sucursal.id} value={sucursal.id}>
                {sucursal.nombre}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterTotal count={vehiculosFiltrados.length} />
      </FilterBar>

      <div className="card table-card">
        <div className="card-body">
          <div className="table-responsive">
            <table className="table-erp tabla-documentacion text-center">
              <thead>
                <tr>
                  <th className="col-id">ID</th>
                  <th className="col-marca">Marca y Modelo</th>
                  <th className="col-vin">N° de VIN</th>
                  <th className="col-estado">Estado</th>
                  {tiposOrdenados.map((tipo) => (
                    <th key={tipo.id} className="col-doc">{etiquetaTipoDocumento(tipo.nombre)}</th>
                  ))}
                  {puedeModificar && <th className="acciones-cell col-acciones">Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {cargando && (
                  <tr>
                    <td colSpan={columnasFijas + tiposOrdenados.length} className="empty-state">Cargando...</td>
                  </tr>
                )}

                {!cargando && vehiculosDeLaPagina.length === 0 && (
                  <tr>
                    <td colSpan={columnasFijas + tiposOrdenados.length} className="empty-state">No hay vehículos para mostrar.</td>
                  </tr>
                )}

                {!cargando && vehiculosDeLaPagina.map((vehiculo) => (
                  <tr key={vehiculo.id}>
                    <td className="col-id text-muted small">{vehiculo.id}</td>
                    <td className="col-marca text-start fw-medium" title={`${vehiculo.marca_nombre} ${vehiculo.modelo_nombre}`}>
                      {vehiculo.marca_nombre} {vehiculo.modelo_nombre}
                    </td>
                    <td className="col-vin small">{vehiculo.vin}</td>
                    <td className="col-estado">{renderEstadoVehiculo(vehiculo)}</td>
                    {tiposOrdenados.map((tipo) => (
                      <td key={tipo.id} className="col-doc">{renderCelda(vehiculo, tipo)}</td>
                    ))}
                    {puedeModificar && (
                      <td className="acciones-cell col-acciones">
                        <div className="d-flex justify-content-center gap-2">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-info"
                            title="Ver / cargar documentación"
                            onClick={() => abrirFormulario({ vehiculoId: vehiculo.id })}
                          >
                            <i className="bi bi-eye"></i>
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            title="Editar"
                            onClick={() => abrirFormulario({ vehiculoId: vehiculo.id })}
                          >
                            <i className="bi bi-pencil"></i>
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {totalPaginas > 1 && (
          <div className="card-footer">
            <PaginadorTabla
              currentPage={paginaActual}
              totalCount={vehiculosFiltrados.length}
              pageSize={vehiculosPorPagina}
              onPageChange={setPaginaActual}
              onPageSizeChange={cambiarTamanoPagina}
            />
          </div>
        )}
      </div>

      <DocumentacionForm
        isOpen={formulario.abierto}
        documentoId={formulario.documentoId}
        vehiculoInicial={formulario.vehiculoId}
        tipoInicial={formulario.tipoId}
        onClose={cerrarFormulario}
        onSaved={alGuardar}
      />
    </div>
  );
}

export default DocumentacionPage;

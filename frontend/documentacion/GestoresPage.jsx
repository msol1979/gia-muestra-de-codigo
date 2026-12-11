import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { documentacionApi } from '../../../api/documentacionApi';
import BadgeEstado from '../../../components/common/BadgeEstado';
import PaginadorTabla from '../../../components/common/PaginadorTabla';
import { FilterBar, FilterField, FilterTotal } from '../../../components/common/FilterBar';
import Toast from '../../../components/common/Toast';
import useAviso from '../../../hooks/useAviso';
import useConfirm from '../../../hooks/useConfirm';
import GestorForm from '../components/GestorForm';
import GestorViewModal from '../components/GestorViewModal';

function GestoresPage() {
  const [busqueda, setBusqueda] = useState('');
  const [gestores, setGestores] = useState([]);
  const [verInactivos, setVerInactivos] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [paginaActual, setPaginaActual] = useState(1);
  // Ventana de alta y edición: gestorId null = alta; con un id = edición de ese gestor
  const [formulario, setFormulario] = useState({ abierto: false, gestorId: null });
  const [gestorParaVer, setGestorParaVer] = useState(null);
  const [gestoresPorPagina, setGestoresPorPagina] = useState(10);
  const confirmar = useConfirm();
  const { aviso, mostrarAviso, cerrarAviso } = useAviso();

  const cargarGestores = async () => {
    try {
      setCargando(true);
      // El backend ya filtra estado='activo' por defecto en el listado
      // normal; para ver también los inactivos hay que pedirlo explícito.
      const params = verInactivos ? { estado: 'inactivo' } : {};
      const data = await documentacionApi.getGestores(params);
      const lista = data.results || data;
      // El gestor recién creado debe quedar primero, incluso si el backend
      // mantiene el orden alfabético histórico.
      setGestores([...lista].sort((a, b) => Number(b.id) - Number(a.id)));
    } catch (error) {
      console.error('Error al traer los gestores:', error);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarGestores();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verInactivos]);

  const normalizarTexto = (texto) => {
    if (!texto) return '';
    return texto.toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  };

  const gestoresFiltrados = busqueda
    ? gestores.filter((g) => {
        const texto = normalizarTexto(busqueda);
        return (
          normalizarTexto(g.nombre).includes(texto) ||
          normalizarTexto(g.apellido).includes(texto) ||
          normalizarTexto(g.telefono).includes(texto) ||
          normalizarTexto(g.email).includes(texto)
        );
      })
    : gestores;

  const indiceUltimo = paginaActual * gestoresPorPagina;
  const indicePrimero = indiceUltimo - gestoresPorPagina;
  const gestoresDeLaPagina = gestoresFiltrados.slice(indicePrimero, indiceUltimo);

  const totalPaginas = Math.ceil(gestoresFiltrados.length / gestoresPorPagina);

  const cambiarTamanoPagina = (nuevoTamano) => {
    setGestoresPorPagina(nuevoTamano);
    setPaginaActual(1);
  };

  const abrirFormulario = (gestorId = null) => setFormulario({ abierto: true, gestorId });
  const cerrarFormulario = () => setFormulario({ abierto: false, gestorId: null });
  const alGuardar = () => {
    cerrarFormulario();
    setPaginaActual(1);
    cargarGestores();
    mostrarAviso('success', 'El gestor fue guardado correctamente.', 'Gestores actualizados');
  };

  const handleCambiarEstado = async (gestor) => {
    const nuevoEstado = gestor.estado === 'activo' ? 'inactivo' : 'activo';
    const esBaja = nuevoEstado === 'inactivo';
    const accion = esBaja ? 'dar de baja' : 'reactivar';

    const confirmado = await confirmar({
      tone: esBaja ? 'danger' : 'success',
      icon: esBaja ? 'bi bi-person-x' : 'bi bi-person-check',
      title: esBaja ? 'Dar de baja gestor' : 'Reactivar gestor',
      question: (
        <>¿Confirmás {accion} a <strong>{gestor.nombre} {gestor.apellido}</strong>?</>
      ),
      details: [
        { etiqueta: 'Teléfono', valor: gestor.telefono || '---' },
        { etiqueta: 'Email', valor: gestor.email || '---' },
      ],
      consequences: esBaja
        ? 'El gestor deja de aparecer en el listado activo. Los documentos ya vinculados conservan su historial.'
        : 'El gestor vuelve a estar disponible para asignar a nuevos trámites.',
      confirmLabel: esBaja ? 'Dar de baja' : 'Reactivar',
      errorPorDefecto: 'No se pudo cambiar el estado del gestor.',
      onConfirm: () => documentacionApi.updateGestor(gestor.id, { estado: nuevoEstado }),
    });

    if (confirmado) {
      mostrarAviso(
        'success',
        esBaja ? 'El gestor fue dado de baja.' : 'El gestor fue reactivado.',
        'Gestores actualizados'
      );
      cargarGestores();
    }
  };

  return (
    <div className="container-fluid page-container">
      <Toast aviso={aviso} onClose={cerrarAviso} />

      <div className="page-header">
        <div>
          <h2 className="page-title">Gestores</h2>
          <p className="page-subtitle">Administración de los gestores que realizan los trámites de documentación.</p>
        </div>
        <div className="d-flex gap-2">
          <Link to="/documentacion" className="btn btn-outline-secondary">
            <i className="bi bi-arrow-left me-2"></i>
            Volver a Documentación
          </Link>
          <button type="button" className="btn btn-create" onClick={() => abrirFormulario()}>
            <i className="bi bi-person-plus-fill me-2"></i>
            Agregar Gestor
          </button>
        </div>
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
              placeholder="Buscar por nombre, teléfono o email..."
              value={busqueda}
              onChange={(e) => { setBusqueda(e.target.value); setPaginaActual(1); }}
            />
          </div>
        </FilterField>
        <FilterField>
          <div className="form-check form-switch mb-2">
            <input
              className="form-check-input"
              type="checkbox"
              id="verInactivos"
              checked={verInactivos}
              onChange={(e) => { setVerInactivos(e.target.checked); setPaginaActual(1); }}
            />
            <label className="form-check-label text-muted small" htmlFor="verInactivos">
              Ver dados de baja
            </label>
          </div>
        </FilterField>
        <FilterTotal count={gestoresFiltrados.length} />
      </FilterBar>

      <div className="card table-card">
        <div className="card-body">
          <div className="table-responsive">
            <table className="table-erp">
              <thead>
                <tr>
                  <th>ID</th>
                  <th className="text-start">Nombre</th>
                  <th className="text-start">Teléfono</th>
                  <th className="text-start">Email</th>
                  <th>Estado</th>
                  <th className="acciones-cell">Acciones</th>
                </tr>
              </thead>
              <tbody className="align-middle">
                {cargando && (
                  <tr><td colSpan={6} className="empty-state">Cargando...</td></tr>
                )}

                {!cargando && gestoresDeLaPagina.length === 0 && (
                  <tr><td colSpan={6} className="empty-state">No hay gestores para mostrar.</td></tr>
                )}

                {!cargando && gestoresDeLaPagina.map((gestor) => (
                  <tr key={gestor.id}>
                    <td className="text-muted">{gestor.id}</td>
                    <td className="text-start fw-medium">{gestor.apellido}, {gestor.nombre}</td>
                    <td className="text-start">{gestor.telefono}</td>
                    <td className="text-start">{gestor.email || '—'}</td>
                    <td>
                      <BadgeEstado estado={gestor.estado} />
                    </td>
                    <td className="acciones-cell">
                      <div className="d-flex gap-2">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-info"
                          title="Ver"
                          aria-label={`Ver ${gestor.nombre} ${gestor.apellido}`}
                          onClick={() => setGestorParaVer(gestor)}
                        >
                          <i className="bi bi-eye-fill"></i>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          title="Editar"
                          onClick={() => abrirFormulario(gestor.id)}
                        >
                          <i className="bi bi-pencil"></i>
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${gestor.estado === 'activo' ? 'btn-outline-danger' : 'btn-outline-success'}`}
                          title={gestor.estado === 'activo' ? 'Dar de baja' : 'Reactivar'}
                          onClick={() => handleCambiarEstado(gestor)}
                        >
                          <i className={`bi ${gestor.estado === 'activo' ? 'bi-person-x' : 'bi-person-check'}`}></i>
                        </button>
                      </div>
                    </td>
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
              totalCount={gestoresFiltrados.length}
              pageSize={gestoresPorPagina}
              onPageChange={setPaginaActual}
              onPageSizeChange={cambiarTamanoPagina}
            />
          </div>
        )}
      </div>

      <GestorViewModal
        isOpen={Boolean(gestorParaVer)}
        gestor={gestorParaVer}
        onClose={() => setGestorParaVer(null)}
      />

      <GestorForm
        isOpen={formulario.abierto}
        gestorId={formulario.gestorId}
        onClose={cerrarFormulario}
        onSaved={alGuardar}
      />
    </div>
  );
}

export default GestoresPage;

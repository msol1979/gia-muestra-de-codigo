import { useState, useEffect } from 'react';
import { documentacionApi } from '../../../api/documentacionApi';
import ModalShell from '../../../components/common/ModalShell';
import FormError from '../../../components/common/FormError';
import Spinner from '../../../components/common/Spinner';

const DATOS_VACIOS = {
  nombre: '',
  apellido: '',
  telefono: '',
  email: '',
};

const FORM_ID = 'gestor-form';

// Ventana emergente para dar de alta o editar un gestor. Usa el ModalShell
// compartido para mantener el mismo contrato visual y de accesibilidad que el
// resto de los formularios de la app.
const GestorForm = ({ isOpen, onClose, onSaved, gestorId = null }) => {
  const editando = Boolean(gestorId);

  const [formData, setFormData] = useState(DATOS_VACIOS);
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    setFormData(DATOS_VACIOS);
    setError(null);
    if (!gestorId) {
      setCargando(false);
      return undefined;
    }

    let cancelado = false;
    const cargarGestor = async () => {
      setCargando(true);
      try {
        const data = await documentacionApi.getGestorById(gestorId);
        if (cancelado) return;
        setFormData({
          nombre: data.nombre || '',
          apellido: data.apellido || '',
          telefono: data.telefono || '',
          email: data.email || '',
        });
      } catch (err) {
        if (cancelado) return;
        console.error('Error al cargar el gestor:', err);
        setError('No se pudo cargar el gestor. Cerrá el formulario y volvé a intentar.');
      } finally {
        if (!cancelado) setCargando(false);
      }
    };

    cargarGestor();
    return () => {
      cancelado = true;
    };
  }, [isOpen, gestorId]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setError(null);

    try {
      if (editando) {
        await documentacionApi.updateGestor(gestorId, formData);
      } else {
        await documentacionApi.createGestor(formData);
      }
      onSaved();
    } catch (err) {
      console.error('Error al guardar el gestor:', err);
      const detalle = err.response?.data
        ? JSON.stringify(err.response.data)
        : 'No se pudo conectar con el backend.';
      setError(`Error al guardar: ${detalle}`);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={editando ? 'Editar Gestor' : 'Nuevo Gestor'}
      icon="bi bi-person-badge"
      variant="form"
      size="md"
      busy={guardando}
      footer={(
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={guardando}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form={FORM_ID}
            className="btn btn-gold"
            disabled={guardando || cargando}
          >
            {guardando ? 'Guardando...' : (editando ? 'Guardar Cambios' : 'Guardar Gestor')}
          </button>
        </>
      )}
    >
      {cargando ? (
        <div className="py-4">
          <Spinner size="sm" />
        </div>
      ) : (
        <form id={FORM_ID} onSubmit={handleSubmit}>
          {error && <FormError message={error} />}

          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label fw-semibold" htmlFor="gestor-nombre">Nombre</label>
              <input
                id="gestor-nombre"
                type="text"
                name="nombre"
                className="form-control"
                value={formData.nombre}
                onChange={handleChange}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold" htmlFor="gestor-apellido">Apellido</label>
              <input
                id="gestor-apellido"
                type="text"
                name="apellido"
                className="form-control"
                value={formData.apellido}
                onChange={handleChange}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold" htmlFor="gestor-telefono">Teléfono</label>
              <input
                id="gestor-telefono"
                type="text"
                name="telefono"
                className="form-control"
                value={formData.telefono}
                onChange={handleChange}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold" htmlFor="gestor-email">Email</label>
              <input
                id="gestor-email"
                type="email"
                name="email"
                className="form-control"
                value={formData.email}
                onChange={handleChange}
              />
              <small className="text-muted">Opcional.</small>
            </div>
          </div>
        </form>
      )}
    </ModalShell>
  );
};

export default GestorForm;

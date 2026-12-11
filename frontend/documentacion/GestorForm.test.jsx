import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({
  getGestorById: vi.fn(),
  createGestor: vi.fn(),
  updateGestor: vi.fn(),
}));

vi.mock('../../../api/documentacionApi', () => ({
  documentacionApi: {
    getGestorById: mocks.getGestorById,
    createGestor: mocks.createGestor,
    updateGestor: mocks.updateGestor,
  },
}));

import GestorForm from './GestorForm';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createGestor.mockResolvedValue({});
  mocks.updateGestor.mockResolvedValue({});
  mocks.getGestorById.mockResolvedValue({
    id: 5,
    nombre: 'Carlos',
    apellido: 'Gómez',
    telefono: '3815551234',
    email: 'carlos@example.com',
  });
});

describe('GestorForm — ModalShell y CRUD', () => {
  it('crea un gestor y avisa con onSaved', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    render(<GestorForm isOpen onClose={vi.fn()} onSaved={onSaved} />);

    const dialogo = await screen.findByRole('dialog', { name: /Nuevo Gestor/i });
    expect(dialogo.className).toContain('modal-shell--form');

    await user.type(screen.getByLabelText('Nombre'), 'María');
    await user.type(screen.getByLabelText('Apellido'), 'López');
    await user.type(screen.getByLabelText('Teléfono'), '3815559999');
    await user.click(screen.getByRole('button', { name: /Guardar Gestor/i }));

    await waitFor(() =>
      expect(mocks.createGestor).toHaveBeenCalledWith(expect.objectContaining({
        nombre: 'María',
        apellido: 'López',
        telefono: '3815559999',
      }))
    );
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it('carga y actualiza un gestor existente', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    render(<GestorForm isOpen gestorId={5} onClose={vi.fn()} onSaved={onSaved} />);

    expect(await screen.findByRole('dialog', { name: /Editar Gestor/i })).toBeInTheDocument();
    expect(await screen.findByDisplayValue('Carlos')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Teléfono'));
    await user.type(screen.getByLabelText('Teléfono'), '3815550000');
    await user.click(screen.getByRole('button', { name: /Guardar Cambios/i }));

    await waitFor(() =>
      expect(mocks.updateGestor).toHaveBeenCalledWith(5, expect.objectContaining({
        telefono: '3815550000',
      }))
    );
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it('muestra el error del backend dentro del formulario', async () => {
    mocks.createGestor.mockRejectedValue(new Error('El teléfono ya existe.'));
    const user = userEvent.setup();
    render(<GestorForm isOpen onClose={vi.fn()} onSaved={vi.fn()} />);

    await screen.findByRole('dialog', { name: /Nuevo Gestor/i });
    await user.type(screen.getByLabelText('Nombre'), 'María');
    await user.type(screen.getByLabelText('Apellido'), 'López');
    await user.type(screen.getByLabelText('Teléfono'), '3815559999');
    await user.click(screen.getByRole('button', { name: /Guardar Gestor/i }));

    expect(await screen.findByText(/Error al guardar/i)).toBeInTheDocument();
  });
});

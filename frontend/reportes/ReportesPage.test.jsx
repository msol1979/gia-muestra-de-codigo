import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  user: { id: 1, rol_nombre: 'gerente', is_superuser: false },
  getMensualVentas: vi.fn(),
  getVehiculosPorEstado: vi.fn(),
  getSucursales: vi.fn(),
  getVencimientoCheques: vi.fn(),
  getVencimientoPagares: vi.fn(),
  getCuotasACobrar: vi.fn(),
  getDeudores: vi.fn(),
  getDiario: vi.fn(),
}));

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({ user: mocks.user }),
}));

vi.mock('../../../api/reportesApi', () => ({
  reportesApi: {
    getMensualVentas: mocks.getMensualVentas,
    getVehiculosPorEstado: mocks.getVehiculosPorEstado,
    getSucursales: mocks.getSucursales,
    getVencimientoCheques: mocks.getVencimientoCheques,
    getVencimientoPagares: mocks.getVencimientoPagares,
    getCuotasACobrar: mocks.getCuotasACobrar,
    getDeudores: mocks.getDeudores,
    getDiario: mocks.getDiario,
  },
}));

import ReportesPage from './ReportesPage';

const diario = {
  fecha: '2026-11-04',
  sucursal: 'Casa Central',
  ventas: [],
  cobros: [],
  traslados: [],
  vehiculos_nuevos: [],
  total_facturado_hoy: 0,
  total_cobrado_hoy: 0,
};

const stock = {
  sucursal: 'Casa Central',
  total_vehiculos: 3,
  totales_por_estado: [
    { estado: 'en_stock', estado_display: 'En Stock', cantidad: 3 },
  ],
};

const ventas = {
  mes: 11,
  anio: 2026,
  sucursal: 'Casa Central',
  cantidad_ventas: 0,
  total_facturado: 0,
  vehiculos_vendidos: [],
};

const cheques = { sucursal: 'Casa Central', total_cheques: 0, monto_total: 0, cheques: [] };
const pagares = { sucursal: 'Casa Central', total_pagares: 0, monto_total: 0, pagares: [] };
const cuotas = { sucursal: 'Casa Central', total_cuotas: 0, monto_total: 0, cuotas: [] };
const deudores = {
  sucursal: 'Casa Central',
  deudores_vencidos: [],
  proximos_vencimientos: [],
  total_vencido: 0,
  total_proximo: 0,
};

const configurarApi = () => {
  mocks.getMensualVentas.mockResolvedValue(ventas);
  mocks.getVehiculosPorEstado.mockResolvedValue(stock);
  mocks.getSucursales.mockResolvedValue([]);
  mocks.getVencimientoCheques.mockResolvedValue(cheques);
  mocks.getVencimientoPagares.mockResolvedValue(pagares);
  mocks.getCuotasACobrar.mockResolvedValue(cuotas);
  mocks.getDeudores.mockResolvedValue(deudores);
  mocks.getDiario.mockResolvedValue(diario);
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user = { id: 1, rol_nombre: 'gerente', is_superuser: false };
  configurarApi();
});

describe('ReportesPage — visibilidad por rol', () => {
  it('gerente ve stock, diario, ventas y cobranzas', async () => {
    render(<ReportesPage />);

    expect(await screen.findByText('Vehículos por Estado')).toBeInTheDocument();
    expect(await screen.findByText('Reporte Diario')).toBeInTheDocument();
    expect(await screen.findByText('Reporte Mensual de Ventas')).toBeInTheDocument();
    expect(await screen.findByText('Vencimiento de Cheques')).toBeInTheDocument();
    expect(await screen.findByText('Deudores')).toBeInTheDocument();

    await waitFor(() => expect(mocks.getVehiculosPorEstado).toHaveBeenCalled());
    await waitFor(() => expect(mocks.getMensualVentas).toHaveBeenCalledWith(11, 2026, undefined));
  });

  it('vendedor solo ve stock y no dispara reportes de ventas', async () => {
    mocks.user = { id: 2, rol_nombre: 'vendedor', is_superuser: false };
    render(<ReportesPage />);

    expect(await screen.findByText('Vehículos por Estado')).toBeInTheDocument();
    expect(screen.queryByText('Reporte Diario')).not.toBeInTheDocument();
    expect(screen.queryByText('Reporte Mensual de Ventas')).not.toBeInTheDocument();
    expect(screen.getByText(/Tu rol no tiene acceso a los reportes/i)).toBeInTheDocument();

    await waitFor(() => expect(mocks.getVehiculosPorEstado).toHaveBeenCalled());
    expect(mocks.getMensualVentas).not.toHaveBeenCalled();
    expect(mocks.getVencimientoCheques).not.toHaveBeenCalled();
  });

  it('un superadministrador sí puede cargar la lista de sucursales', async () => {
    mocks.user = { id: 1, rol_nombre: 'superadministrador', is_superuser: true };
    mocks.getSucursales.mockResolvedValue([
      { id: 1, nombre: 'Casa Central' },
      { id: 2, nombre: 'Sucursal Norte' },
    ]);
    render(<ReportesPage />);

    expect(await screen.findByRole('option', { name: 'Sucursal Norte' })).toBeInTheDocument();
    await waitFor(() => expect(mocks.getSucursales).toHaveBeenCalled());
  });
});

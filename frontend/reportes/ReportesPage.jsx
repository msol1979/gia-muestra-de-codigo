import { useState, useEffect } from 'react';
import { reportesApi } from '../../../api/reportesApi';
import { useAuth } from '../../../context/AuthContext';
import { exportarCSV } from '../../../utils/exportarCSV';
import Spinner from '../../../components/common/Spinner';
import '../../../styles/reportes.css';

const NOMBRES_MES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];


function formatearMoneda(valor) {
  const numero = Number(valor) || 0;
  return numero.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
}

function BotonExportarCSV({ onClick }) {
  return (
    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onClick}>
      <i className="bi bi-download me-1"></i> Exportar CSV
    </button>
  );
}

function ReportesPage() {
  const { user } = useAuth();
  const esSuperadministrador = Boolean(user?.is_superuser) || user?.rol_nombre === 'superadministrador';
  const puedeVerVentas = esSuperadministrador || ['gerente', 'administrativo'].includes(user?.rol_nombre);

  const hoy = new Date();
  const [mes, setMes] = useState(hoy.getMonth() + 1);
  const [anio, setAnio] = useState(hoy.getFullYear());
  const [sucursales, setSucursales] = useState([]);
  const [sucursalSeleccionada, setSucursalSeleccionada] = useState('');

  const [reporteVentas, setReporteVentas] = useState(null);
  const [reporteStock, setReporteStock] = useState(null);
  const [reporteCheques, setReporteCheques] = useState(null);
  const [reportePagares, setReportePagares] = useState(null);
  const [reporteCuotas, setReporteCuotas] = useState(null);
  const [reporteDeudores, setReporteDeudores] = useState(null);
  const [reporteDiario, setReporteDiario] = useState(null);
  const [cargandoVentas, setCargandoVentas] = useState(false);
  const [cargandoStock, setCargandoStock] = useState(true);
  const [cargandoCheques, setCargandoCheques] = useState(false);
  const [cargandoPagares, setCargandoPagares] = useState(false);
  const [cargandoCuotas, setCargandoCuotas] = useState(false);
  const [cargandoDeudores, setCargandoDeudores] = useState(false);
  const [cargandoDiario, setCargandoDiario] = useState(false);
  const [filtroEstadoCheque, setFiltroEstadoCheque] = useState('');
  const [filtroEstadoPagare, setFiltroEstadoPagare] = useState('');
  const [filtroClienteDeudor, setFiltroClienteDeudor] = useState('');
  const [filtroDesdeDeudor, setFiltroDesdeDeudor] = useState('');
  const [filtroHastaDeudor, setFiltroHastaDeudor] = useState('');
  const [error, setError] = useState('');

  const cargarSucursales = async () => {
    if (!esSuperadministrador) return;
    try {
      const data = await reportesApi.getSucursales();
      setSucursales(data);
    } catch (err) {
      console.error('Error al cargar las sucursales:', err);
    }
  };

  const cargarVentas = async () => {
    if (!puedeVerVentas) return;
    setCargandoVentas(true);
    setError('');
    try {
      const data = await reportesApi.getMensualVentas(mes, anio, sucursalSeleccionada || undefined);
      setReporteVentas(data);
    } catch (err) {
      console.error('Error al cargar el reporte de ventas:', err);
      setError('No se pudo cargar el reporte de ventas.');
    } finally {
      setCargandoVentas(false);
    }
  };

  const cargarStock = async () => {
    setCargandoStock(true);
    try {
      const data = await reportesApi.getVehiculosPorEstado(sucursalSeleccionada || undefined);
      setReporteStock(data);
    } catch (err) {
      console.error('Error al cargar el reporte de stock:', err);
    } finally {
      setCargandoStock(false);
    }
  };

  const cargarCheques = async () => {
    if (!puedeVerVentas) return;
    setCargandoCheques(true);
    try {
      const params = {};
      if (sucursalSeleccionada) params.sucursal = sucursalSeleccionada;
      if (filtroEstadoCheque) params.estado = filtroEstadoCheque;
      const data = await reportesApi.getVencimientoCheques(params);
      setReporteCheques(data);
    } catch (err) {
      console.error('Error al cargar el reporte de cheques:', err);
    } finally {
      setCargandoCheques(false);
    }
  };

  const cargarPagares = async () => {
    if (!puedeVerVentas) return;
    setCargandoPagares(true);
    try {
      const params = {};
      if (sucursalSeleccionada) params.sucursal = sucursalSeleccionada;
      if (filtroEstadoPagare) params.estado = filtroEstadoPagare;
      const data = await reportesApi.getVencimientoPagares(params);
      setReportePagares(data);
    } catch (err) {
      console.error('Error al cargar el reporte de pagarés:', err);
    } finally {
      setCargandoPagares(false);
    }
  };

  const cargarCuotas = async () => {
    if (!puedeVerVentas) return;
    setCargandoCuotas(true);
    try {
      const params = {};
      if (sucursalSeleccionada) params.sucursal = sucursalSeleccionada;
      const data = await reportesApi.getCuotasACobrar(params);
      setReporteCuotas(data);
    } catch (err) {
      console.error('Error al cargar el reporte de cuotas:', err);
    } finally {
      setCargandoCuotas(false);
    }
  };

  const cargarDeudores = async () => {
    if (!puedeVerVentas) return;
    setCargandoDeudores(true);
    try {
      const params = {};
      if (sucursalSeleccionada) params.sucursal = sucursalSeleccionada;
      if (filtroClienteDeudor) params.cliente = filtroClienteDeudor;
      if (filtroDesdeDeudor) params.desde = filtroDesdeDeudor;
      if (filtroHastaDeudor) params.hasta = filtroHastaDeudor;
      const data = await reportesApi.getDeudores(params);
      setReporteDeudores(data);
    } catch (err) {
      console.error('Error al cargar el reporte de deudores:', err);
    } finally {
      setCargandoDeudores(false);
    }
  };

  const cargarDiario = async () => {
    if (!puedeVerVentas) return;
    setCargandoDiario(true);
    try {
      const params = {};
      if (sucursalSeleccionada) params.sucursal = sucursalSeleccionada;
      const data = await reportesApi.getDiario(params);
      setReporteDiario(data);
    } catch (err) {
      console.error('Error al cargar el reporte diario:', err);
    } finally {
      setCargandoDiario(false);
    }
  };

  useEffect(() => {
    cargarSucursales();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    cargarStock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sucursalSeleccionada]);

  useEffect(() => {
    cargarVentas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mes, anio, sucursalSeleccionada]);

  useEffect(() => {
    cargarCheques();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sucursalSeleccionada, filtroEstadoCheque]);

  useEffect(() => {
    cargarPagares();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sucursalSeleccionada, filtroEstadoPagare]);

  useEffect(() => {
    cargarCuotas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sucursalSeleccionada]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      cargarDeudores();
    }, 400);
    return () => clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sucursalSeleccionada, filtroClienteDeudor, filtroDesdeDeudor, filtroHastaDeudor]);

  useEffect(() => {
    cargarDiario();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sucursalSeleccionada]);

  const exportarVentas = () => {
    exportarCSV(
      `ventas_${anio}_${mes}.csv`,
      [
        { header: 'Fecha', key: 'fecha' },
        { header: 'Vehículo', key: 'vehiculo' },
        { header: 'Patente/VIN', key: 'identificador' },
        { header: 'Vendedor', key: 'vendedor' },
        { header: 'Precio final', key: 'precio_final' },
      ],
      reporteVentas.vehiculos_vendidos.map((v) => ({
        fecha: v.fecha_operacion,
        vehiculo: `${v.marca} ${v.modelo}`,
        identificador: v.patente || v.vin,
        vendedor: v.vendedor,
        precio_final: v.precio_final,
      }))
    );
  };

  const exportarCheques = () => {
    exportarCSV(
      'vencimiento_cheques.csv',
      [
        { header: 'N° Documento', key: 'numero_documento' },
        { header: 'Banco', key: 'banco_emisor' },
        { header: 'Cliente', key: 'cliente' },
        { header: 'Vencimiento', key: 'fecha_cobro' },
        { header: 'Estado', key: 'estado_display' },
        { header: 'Monto', key: 'monto' },
      ],
      reporteCheques.cheques
    );
  };

  const exportarPagares = () => {
    exportarCSV(
      'vencimiento_pagares.csv',
      [
        { header: 'N° Documento', key: 'numero_documento' },
        { header: 'Titular', key: 'titular' },
        { header: 'Cliente', key: 'cliente' },
        { header: 'Vencimiento', key: 'fecha_cobro' },
        { header: 'Estado', key: 'estado_display' },
        { header: 'Monto', key: 'monto' },
      ],
      reportePagares.pagares
    );
  };

  const exportarCuotas = () => {
    exportarCSV(
      'cuotas_a_cobrar.csv',
      [
        { header: 'N° Cuota', key: 'numero_cuota' },
        { header: 'Cliente', key: 'cliente' },
        { header: 'Vencimiento', key: 'fecha_vencimiento' },
        { header: 'Estado', key: 'estado_display' },
        { header: 'Monto', key: 'monto_cuota' },
      ],
      reporteCuotas.cuotas
    );
  };

  const exportarDeudores = () => {
    exportarCSV(
      'deudores.csv',
      [
        { header: 'Tipo', key: 'tipo' },
        { header: 'Cliente', key: 'cliente' },
        { header: 'Sucursal', key: 'sucursal' },
        { header: 'Cheques', key: 'monto_cheques' },
        { header: 'Pagarés', key: 'monto_pagares' },
        { header: 'Cuotas', key: 'monto_cuotas' },
        { header: 'Total', key: 'monto_total' },
      ],
      [
        ...reporteDeudores.deudores_vencidos.map((d) => ({ tipo: 'Vencida', ...d })),
        ...reporteDeudores.proximos_vencimientos.map((d) => ({ tipo: 'Próxima', ...d })),
      ]
    );
  };

  const exportarDiarioVentas = () => {
    exportarCSV(
      `movimientos_${reporteDiario.fecha}_ventas.csv`,
      [
        { header: 'Cliente', key: 'cliente' },
        { header: 'Vehículo', key: 'vehiculo' },
        { header: 'Sucursal', key: 'sucursal' },
        { header: 'Precio final', key: 'precio_final' },
      ],
      reporteDiario.ventas
    );
  };

  const exportarDiarioCobros = () => {
    exportarCSV(
      `movimientos_${reporteDiario.fecha}_cobros.csv`,
      [
        { header: 'Origen', key: 'origen_display' },
        { header: 'Forma de cobro', key: 'forma_cobro' },
        { header: 'Sucursal', key: 'sucursal' },
        { header: 'Monto', key: 'monto_pagado' },
      ],
      reporteDiario.cobros
    );
  };

  return (
    <div className="container-fluid page-container">

      <div className="page-header">
        <div>
          <h2 className="page-title">Reportes</h2>
          <p className="page-subtitle">Panel gerencial: stock, ventas y cobranzas.</p>
        </div>
      </div>

      {/* -------- Diario (movimientos de hoy) -------- */}
      {puedeVerVentas && (
        <div className="card table-card report-card mb-4">
          <div className="report-card__header">
            <h5 className="page-title mb-0">Reporte Diario</h5>
            {reporteDiario && (
              <div className="page-subtitle">{reporteDiario.fecha} — {reporteDiario.sucursal}</div>
            )}
          </div>

          <div className="report-card__body">
            {cargandoDiario && <Spinner size="sm" />}

            {!cargandoDiario && reporteDiario && (
              <>
                <div className="row g-3 mb-4">
                  <div className="col-md-6">
                    <div className="report-kpi">
                      <div className="report-kpi__value">{formatearMoneda(reporteDiario.total_facturado_hoy)}</div>
                      <div className="text-muted">Facturado hoy ({reporteDiario.ventas.length} venta{reporteDiario.ventas.length === 1 ? '' : 's'})</div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="report-kpi">
                      <div className="report-kpi__value">{formatearMoneda(reporteDiario.total_cobrado_hoy)}</div>
                      <div className="text-muted">Cobrado hoy ({reporteDiario.cobros.length} cobro{reporteDiario.cobros.length === 1 ? '' : 's'})</div>
                    </div>
                  </div>
                </div>

                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h6 className="fw-bold text-dark m-0">Ventas de hoy</h6>
                  <BotonExportarCSV onClick={exportarDiarioVentas} />
                </div>
                <div className="table-responsive report-table-wrap"><table className="table-erp">
                  <thead>
                    <tr>
                      <th>Cliente</th>
                      <th>Vehículo</th>
                      <th>Sucursal</th>
                      <th className="text-end">Precio final</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reporteDiario.ventas.length === 0 && (
                      <tr><td colSpan={4} className="empty-state">Sin ventas hoy.</td></tr>
                    )}
                    {reporteDiario.ventas.map((v) => (
                      <tr key={v.id}>
                        <td>{v.cliente}</td>
                        <td>{v.vehiculo}</td>
                        <td>{v.sucursal}</td>
                        <td className="text-end">{formatearMoneda(v.precio_final)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>

                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h6 className="fw-bold text-dark m-0">Cobros de hoy</h6>
                  <BotonExportarCSV onClick={exportarDiarioCobros} />
                </div>
                <div className="table-responsive report-table-wrap"><table className="table-erp">
                  <thead>
                    <tr>
                      <th>Origen</th>
                      <th>Forma de cobro</th>
                      <th>Sucursal</th>
                      <th className="text-end">Monto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reporteDiario.cobros.length === 0 && (
                      <tr><td colSpan={4} className="empty-state">Sin cobros hoy.</td></tr>
                    )}
                    {reporteDiario.cobros.map((c) => (
                      <tr key={`${c.origen}-${c.id}`}>
                        <td>{c.origen_display || '—'}</td>
                        <td className="text-capitalize">{c.forma_cobro}</td>
                        <td>{c.sucursal}</td>
                        <td className="text-end">{formatearMoneda(c.monto_pagado)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>

                <h6 className="fw-bold text-dark mb-2">Traslados confirmados hoy</h6>
                <div className="table-responsive report-table-wrap"><table className="table-erp">
                  <thead>
                    <tr>
                      <th>Vehículo</th>
                      <th>Origen</th>
                      <th>Destino</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reporteDiario.traslados.length === 0 && (
                      <tr><td colSpan={3} className="empty-state">Sin traslados hoy.</td></tr>
                    )}
                    {reporteDiario.traslados.map((t) => (
                      <tr key={t.id}>
                        <td>{t.vehiculo}</td>
                        <td>{t.origen}</td>
                        <td>{t.destino}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>

                <h6 className="fw-bold text-dark mb-2">Vehículos nuevos en stock hoy</h6>
                <div className="table-responsive report-table-wrap"><table className="table-erp">
                  <thead>
                    <tr>
                      <th>Vehículo</th>
                      <th>Sucursal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reporteDiario.vehiculos_nuevos.length === 0 && (
                      <tr><td colSpan={2} className="empty-state">Sin ingresos nuevos hoy.</td></tr>
                    )}
                    {reporteDiario.vehiculos_nuevos.map((v) => (
                      <tr key={v.id}>
                        <td>{v.vehiculo}</td>
                        <td>{v.sucursal}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              </>
            )}
          </div>
        </div>
      )}

      {/* -------- Vehículos por estado (todos los roles) -------- */}
      <div className="card table-card report-card mb-4">
        <div className="report-card__header">
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h5 className="page-title mb-0">Vehículos por Estado</h5>
              {reporteStock && (
                <div className="page-subtitle">{reporteStock.sucursal}</div>
              )}
            </div>
            {esSuperadministrador && (
              <select
                className="form-select form-select-sm"
               
                value={sucursalSeleccionada}
                onChange={(e) => setSucursalSeleccionada(e.target.value)}
              >
                <option value="">Todas las sucursales</option>
                {sucursales.map((s) => (
                  <option key={s.id} value={s.id}>{s.nombre}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="report-card__body">
          {cargandoStock && <Spinner size="sm" />}

          {!cargandoStock && reporteStock && (
            <div className="row g-3">
              {reporteStock.totales_por_estado.map((fila) => (
                <div className="col-md-4" key={fila.estado}>
                  <div className={`report-stock-card report-stock-card--${fila.estado}`}>
                    <div className="report-stock-card__value">{fila.cantidad}</div>
                    <div>{fila.estado_display}</div>
                  </div>
                </div>
              ))}
              <div className="col-12 text-end text-muted small mt-2">
                Total: {reporteStock.total_vehiculos} vehículos
              </div>
            </div>
          )}
        </div>
      </div>

      {/* -------- Mensual de ventas (superadmin/gerente/administrativo) -------- */}
      {puedeVerVentas ? (
        <>
          <div className="card table-card report-card">
            <div className="report-card__header">
              <h5 className="page-title mb-0">Reporte Mensual de Ventas</h5>
            </div>

            <div className="report-card__toolbar">
              <select className="form-select form-select-sm" value={mes} onChange={(e) => setMes(Number(e.target.value))}>
                {NOMBRES_MES.map((nombre, indice) => (
                  <option key={indice} value={indice + 1}>{nombre}</option>
                ))}
              </select>
              <select className="form-select form-select-sm" value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
                {[hoy.getFullYear() - 1, hoy.getFullYear(), hoy.getFullYear() + 1].map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
              {reporteVentas && <span className="text-muted small ms-2">{reporteVentas.sucursal}</span>}
              {reporteVentas && (
                <div className="ms-auto">
                  <BotonExportarCSV onClick={exportarVentas} />
                </div>
              )}
            </div>

            <div className="report-card__body">
              {error && <div className="alert alert-danger alert-danger-custom" role="alert"><strong>Error:</strong> {error}</div>}
              {cargandoVentas && <Spinner size="sm" />}

              {!cargandoVentas && reporteVentas && (
                <>
                  <div className="row g-3 mb-4">
                    <div className="col-md-6">
                      <div className="report-kpi">
                        <div className="report-kpi__value">{reporteVentas.cantidad_ventas}</div>
                        <div className="text-muted">Ventas completadas</div>
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div className="report-kpi">
                        <div className="report-kpi__value">{formatearMoneda(reporteVentas.total_facturado)}</div>
                        <div className="text-muted">Total facturado</div>
                      </div>
                    </div>
                  </div>

                  <div className="table-responsive report-table-wrap"><table className="table-erp">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Vehículo</th>
                        <th>Patente</th>
                        <th>Vendedor</th>
                        <th className="text-end">Precio final</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reporteVentas.vehiculos_vendidos.length === 0 && (
                        <tr>
                          <td colSpan={5} className="empty-state">
                            Sin ventas completadas en este período.
                          </td>
                        </tr>
                      )}
                      {reporteVentas.vehiculos_vendidos.map((v, indice) => (
                        <tr key={indice}>
                          <td>{v.fecha_operacion}</td>
                          <td>{v.marca} {v.modelo}</td>
                          <td>{v.patente || v.vin}</td>
                          <td>{v.vendedor}</td>
                          <td className="text-end">{formatearMoneda(v.precio_final)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table></div>
                </>
              )}
            </div>
          </div>

          {/* -------- Vencimiento de cheques -------- */}
          <div className="card table-card report-card mt-4">
            <div className="report-card__header">
              <h5 className="page-title mb-0">Vencimiento de Cheques</h5>
            </div>

            <div className="report-card__toolbar">
              <select
                className="form-select form-select-sm"
               
                value={filtroEstadoCheque}
                onChange={(e) => setFiltroEstadoCheque(e.target.value)}
              >
                <option value="">Todos los estados</option>
                <option value="pendiente">Pendiente</option>
                <option value="habilitado">Habilitado</option>
                <option value="vencido">Vencido</option>
                <option value="cobrado">Cobrado</option>
                <option value="rechazado">Rechazado</option>
                <option value="en_gestion">En Gestión</option>
              </select>
              {reporteCheques && <span className="text-muted small ms-2">{reporteCheques.sucursal}</span>}
              {reporteCheques && (
                <div className="ms-auto">
                  <BotonExportarCSV onClick={exportarCheques} />
                </div>
              )}
            </div>

            <div className="report-card__body">
              {cargandoCheques && <Spinner size="sm" />}

              {!cargandoCheques && reporteCheques && (
                <>
                  <div className="row g-3 mb-4">
                    <div className="col-md-6">
                      <div className="report-kpi">
                        <div className="report-kpi__value">{reporteCheques.total_cheques}</div>
                        <div className="text-muted">Cheques</div>
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div className="report-kpi">
                        <div className="report-kpi__value">{formatearMoneda(reporteCheques.monto_total)}</div>
                        <div className="text-muted">Monto total</div>
                      </div>
                    </div>
                  </div>

                  <div className="table-responsive report-table-wrap"><table className="table-erp">
                    <thead>
                      <tr>
                        <th>N° Documento</th>
                        <th>Banco</th>
                        <th>Cliente</th>
                        <th>Vencimiento</th>
                        <th>Estado</th>
                        <th className="text-end">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reporteCheques.cheques.length === 0 && (
                        <tr>
                          <td colSpan={6} className="empty-state">
                            No hay cheques para mostrar.
                          </td>
                        </tr>
                      )}
                      {reporteCheques.cheques.map((c) => (
                        <tr key={c.id}>
                          <td>{c.numero_documento}</td>
                          <td>{c.banco_emisor || '—'}</td>
                          <td>{c.cliente}</td>
                          <td>{c.fecha_cobro}</td>
                          <td>{c.estado_display}</td>
                          <td className="text-end">{formatearMoneda(c.monto)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table></div>
                </>
              )}
            </div>
          </div>

          {/* -------- Vencimiento de pagarés -------- */}
          <div className="card table-card report-card mt-4">
            <div className="report-card__header">
              <h5 className="page-title mb-0">Vencimiento de Pagarés</h5>
            </div>

            <div className="report-card__toolbar">
              <select
                className="form-select form-select-sm"
               
                value={filtroEstadoPagare}
                onChange={(e) => setFiltroEstadoPagare(e.target.value)}
              >
                <option value="">Todos los estados</option>
                <option value="pendiente">Pendiente</option>
                <option value="habilitado">Habilitado</option>
                <option value="vencido">Vencido</option>
                <option value="cobrado">Cobrado</option>
                <option value="rechazado">Rechazado</option>
                <option value="en_gestion">En Gestión</option>
              </select>
              {reportePagares && <span className="text-muted small ms-2">{reportePagares.sucursal}</span>}
              {reportePagares && (
                <div className="ms-auto">
                  <BotonExportarCSV onClick={exportarPagares} />
                </div>
              )}
            </div>

            <div className="report-card__body">
              {cargandoPagares && <Spinner size="sm" />}

              {!cargandoPagares && reportePagares && (
                <>
                  <div className="row g-3 mb-4">
                    <div className="col-md-6">
                      <div className="report-kpi">
                        <div className="report-kpi__value">{reportePagares.total_pagares}</div>
                        <div className="text-muted">Pagarés</div>
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div className="report-kpi">
                        <div className="report-kpi__value">{formatearMoneda(reportePagares.monto_total)}</div>
                        <div className="text-muted">Monto total</div>
                      </div>
                    </div>
                  </div>

                  <div className="table-responsive report-table-wrap"><table className="table-erp">
                    <thead>
                      <tr>
                        <th>N° Documento</th>
                        <th>Titular</th>
                        <th>Cliente</th>
                        <th>Vencimiento</th>
                        <th>Estado</th>
                        <th className="text-end">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportePagares.pagares.length === 0 && (
                        <tr>
                          <td colSpan={6} className="empty-state">
                            No hay pagarés para mostrar.
                          </td>
                        </tr>
                      )}
                      {reportePagares.pagares.map((p) => (
                        <tr key={p.id}>
                          <td>{p.numero_documento}</td>
                          <td>{p.titular || '—'}</td>
                          <td>{p.cliente}</td>
                          <td>{p.fecha_cobro}</td>
                          <td>{p.estado_display}</td>
                          <td className="text-end">{formatearMoneda(p.monto)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table></div>
                </>
              )}
            </div>
          </div>

          {/* -------- Cuotas a cobrar -------- */}
          <div className="card table-card report-card mt-4">
            <div className="report-card__header">
              <h5 className="page-title mb-0">Cuotas a Cobrar</h5>
            </div>

            <div className="report-card__toolbar">
              <span className="text-muted small">Créditos internos — pendientes y vencidas</span>
              {reporteCuotas && <span className="text-muted small ms-2">{reporteCuotas.sucursal}</span>}
              {reporteCuotas && (
                <div className="ms-auto">
                  <BotonExportarCSV onClick={exportarCuotas} />
                </div>
              )}
            </div>

            <div className="report-card__body">
              {cargandoCuotas && <Spinner size="sm" />}

              {!cargandoCuotas && reporteCuotas && (
                <>
                  <div className="row g-3 mb-4">
                    <div className="col-md-6">
                      <div className="report-kpi">
                        <div className="report-kpi__value">{reporteCuotas.total_cuotas}</div>
                        <div className="text-muted">Cuotas</div>
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div className="report-kpi">
                        <div className="report-kpi__value">{formatearMoneda(reporteCuotas.monto_total)}</div>
                        <div className="text-muted">Monto total</div>
                      </div>
                    </div>
                  </div>

                  <div className="table-responsive report-table-wrap"><table className="table-erp">
                    <thead>
                      <tr>
                        <th>N° Cuota</th>
                        <th>Cliente</th>
                        <th>Vencimiento</th>
                        <th>Estado</th>
                        <th className="text-end">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reporteCuotas.cuotas.length === 0 && (
                        <tr>
                          <td colSpan={5} className="empty-state">
                            No hay cuotas pendientes de cobro.
                          </td>
                        </tr>
                      )}
                      {reporteCuotas.cuotas.map((q) => (
                        <tr key={q.id}>
                          <td>{q.numero_cuota}</td>
                          <td>{q.cliente}</td>
                          <td>{q.fecha_vencimiento}</td>
                          <td>{q.estado_display}</td>
                          <td className="text-end">{formatearMoneda(q.monto_cuota)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table></div>
                </>
              )}
            </div>
          </div>

          {/* -------- Deudores -------- */}
          <div className="card table-card report-card mt-4">
            <div className="report-card__header">
              <h5 className="page-title mb-0">Deudores</h5>
            </div>

            <div className="report-card__toolbar report-card__toolbar--wrap">
              <input
                type="text"
                className="form-control form-control-sm"
               
                placeholder="Buscar cliente..."
                value={filtroClienteDeudor}
                onChange={(e) => setFiltroClienteDeudor(e.target.value)}
              />
              <span className="text-muted small">Próximos vencimientos desde</span>
              <input
                type="date"
                className="form-control form-control-sm"
               
                value={filtroDesdeDeudor}
                onChange={(e) => setFiltroDesdeDeudor(e.target.value)}
              />
              <span className="text-muted small">hasta</span>
              <input
                type="date"
                className="form-control form-control-sm"
               
                value={filtroHastaDeudor}
                onChange={(e) => setFiltroHastaDeudor(e.target.value)}
              />
              {reporteDeudores && <span className="text-muted small ms-2">{reporteDeudores.sucursal}</span>}
              {reporteDeudores && (
                <div className="ms-auto">
                  <BotonExportarCSV onClick={exportarDeudores} />
                </div>
              )}
            </div>

            <div className="report-card__body">
              {cargandoDeudores && <Spinner size="sm" />}

              {!cargandoDeudores && reporteDeudores && (
                <>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <h6 className="fw-bold text-danger m-0">Deuda Vencida</h6>
                    <span className="fw-bold text-danger">{formatearMoneda(reporteDeudores.total_vencido)}</span>
                  </div>
                  <div className="table-responsive report-table-wrap"><table className="table-erp">
                    <thead>
                      <tr>
                        <th>Cliente</th>
                        <th>Sucursal</th>
                        <th className="text-end">Cheques</th>
                        <th className="text-end">Pagarés</th>
                        <th className="text-end">Cuotas</th>
                        <th className="text-end">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reporteDeudores.deudores_vencidos.length === 0 && (
                        <tr>
                          <td colSpan={6} className="empty-state">
                            Sin deuda vencida.
                          </td>
                        </tr>
                      )}
                      {reporteDeudores.deudores_vencidos.map((d) => (
                        <tr key={d.cliente_id}>
                          <td>{d.cliente}</td>
                          <td>{d.sucursal}</td>
                          <td className="text-end">{formatearMoneda(d.monto_cheques)}</td>
                          <td className="text-end">{formatearMoneda(d.monto_pagares)}</td>
                          <td className="text-end">{formatearMoneda(d.monto_cuotas)}</td>
                          <td className="text-end fw-bold">{formatearMoneda(d.monto_total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table></div>

                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <h6 className="fw-bold text-dark m-0">Próximos Vencimientos</h6>
                    <span className="fw-bold">{formatearMoneda(reporteDeudores.total_proximo)}</span>
                  </div>
                  <div className="table-responsive report-table-wrap"><table className="table-erp">
                    <thead>
                      <tr>
                        <th>Cliente</th>
                        <th>Sucursal</th>
                        <th className="text-end">Cheques</th>
                        <th className="text-end">Pagarés</th>
                        <th className="text-end">Cuotas</th>
                        <th className="text-end">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reporteDeudores.proximos_vencimientos.length === 0 && (
                        <tr>
                          <td colSpan={6} className="empty-state">
                            Sin próximos vencimientos en el rango elegido.
                          </td>
                        </tr>
                      )}
                      {reporteDeudores.proximos_vencimientos.map((d) => (
                        <tr key={d.cliente_id}>
                          <td>{d.cliente}</td>
                          <td>{d.sucursal}</td>
                          <td className="text-end">{formatearMoneda(d.monto_cheques)}</td>
                          <td className="text-end">{formatearMoneda(d.monto_pagares)}</td>
                          <td className="text-end">{formatearMoneda(d.monto_cuotas)}</td>
                          <td className="text-end fw-bold">{formatearMoneda(d.monto_total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table></div>
                </>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="alert alert-light border p-4 shadow-sm">
          <p className="mb-0 text-secondary">Tu rol no tiene acceso a los reportes de ventas y cobranzas.</p>
        </div>
      )}
    </div>
  );
}

export default ReportesPage;

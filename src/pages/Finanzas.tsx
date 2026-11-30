import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, TrendingUp, TrendingDown, DollarSign, Send, MessageSquare, Plus, Trash2, AlertCircle, Pencil, Check, X, Car } from 'lucide-react';
import { useFinanzas, type Ingreso, type GastoDiario } from '@/hooks/useFinanzas';
import { useApp } from '@/lib/store';
import { useSubscriptions } from '@/hooks/useSubscriptions';
import { toMonthlyFactor } from '@/lib/data';
import { chatWithFinanceAssistant } from '@/services/openai';
import { getHoyArgentina, getHoyArDate, formatFechaCorta } from '@/lib/dateAR';
import { toast } from 'sonner';

const CATEGORIES = [
  'Supermercado', 'Servicios', 'Transporte', 'Comida', 'Entretenimiento', 'Salud', 'Educación', 'Ropa', 'Transferencia', 'Ahorro', 'Otros'
];

export default function Finanzas() {
  const [activeTab, setActiveTab] = useState<'presupuesto'|'gastos'|'chat'>('presupuesto');

  const { configuracion, ingresos, gastosDiarios, jornadas, setSalario, addIngreso, updateIngreso, addGastoDiario, updateGastoDiario, deleteIngreso, deleteGastoDiario, loading } = useFinanzas();
  const { cards, nextMonthTotal } = useApp();
  const { subscriptions } = useSubscriptions();

  // State for forms
  const [salarioInput, setSalarioInput] = useState('');
  const [isEditingSalario, setIsEditingSalario] = useState(false);

  const [nuevoIngreso, setNuevoIngreso] = useState({ monto: '', descripcion: '', tipo: 'variable' as 'fijo' | 'variable' });
  const [nuevoGasto, setNuevoGasto] = useState({ monto: '', categoria: CATEGORIES[0], descripcion: '', medio_pago: 'efectivo' });

  // Edit state for ingresos
  const [editingIngreso, setEditingIngreso] = useState<Ingreso | null>(null);
  const [editIngresoForm, setEditIngresoForm] = useState({ monto: '', descripcion: '', fecha: '', tipo: 'variable' as 'fijo' | 'variable' });
  const [savingIngreso, setSavingIngreso] = useState(false);

  // Edit state for gastos diarios
  const [editingGasto, setEditingGasto] = useState<GastoDiario | null>(null);
  const [editGastoForm, setEditGastoForm] = useState({ monto: '', categoria: CATEGORIES[0], descripcion: '', medio_pago: 'efectivo', fecha: '' });
  const [savingGasto, setSavingGasto] = useState(false);

  // Chat state
  const [chatHistory, setChatHistory] = useState<{role: 'user'|'assistant', content: string}[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  // Calculations for current month.
  // Las fechas se guardan como 'YYYY-MM-DD' (hora Argentina). Comparar por 'YYYY-MM'
  // evita sumar fechas de otros meses y no pierde el día 1 por la zona horaria.
  const arNow = getHoyArDate();
  const mesActual = getHoyArgentina().slice(0, 7);

  // Mostrar todos los ingresos del mes (fijo y variable)
  const ingresosDelMes = useMemo(() => {
    return ingresos.filter(i => i.fecha.slice(0, 7) === mesActual);
  }, [ingresos, mesActual]);

  const totalIngresosVariable = useMemo(() =>
    ingresosDelMes.filter(i => i.tipo === 'variable').reduce((acc, i) => acc + i.monto, 0),
    [ingresosDelMes]);

  const totalIngresosFijo = useMemo(() =>
    ingresosDelMes.filter(i => i.tipo === 'fijo').reduce((acc, i) => acc + i.monto, 0),
    [ingresosDelMes]);

  const gastosDiariosDelMes = useMemo(() => {
    return gastosDiarios.filter(g => g.fecha.slice(0, 7) === mesActual);
  }, [gastosDiarios, mesActual]);

  // Solo las activas, llevadas a su valor mensual (igual que en la pantalla de Suscripciones)
  const totalSuscripciones = subscriptions
    .filter(sub => sub.estado === 'Activa')
    .reduce((acc, sub) => acc + (Number(sub.monto) || 0) * toMonthlyFactor(sub.periodicidad), 0);
  const totalTarjetas = Number(nextMonthTotal) || 0;

  // Uber: jornadas son la fuente de verdad. No registrar Uber también en tabla ingresos.
  const facturadoUberMes = useMemo(() =>
    jornadas
      .filter(j => j.fecha.slice(0, 7) === mesActual)
      .reduce((acc, j) => acc + j.facturado, 0),
    [jornadas, mesActual]);

  const naftaUberMes = useMemo(() =>
    jornadas
      .filter(j => j.fecha.slice(0, 7) === mesActual)
      .reduce((acc, j) => acc + j.gasto_nafta, 0),
    [jornadas, mesActual]);

  const salarioFijo = configuracion?.salario_mensual || 0;
  const totalIngresosVariables = totalIngresosVariable;
  const totalIngresado = salarioFijo + totalIngresosFijo + totalIngresosVariables + facturadoUberMes;

  const totalGastosDiarios = gastosDiariosDelMes.reduce((acc, g) => acc + g.monto, 0);
  const totalGastado = totalGastosDiarios + naftaUberMes + totalTarjetas + totalSuscripciones;

  const saldoDisponible = totalIngresado - totalGastado;

  const daysInMonth = new Date(arNow.getFullYear(), arNow.getMonth() + 1, 0).getDate();
  const daysRemaining = daysInMonth - arNow.getDate() + 1;
  const presupuestoDiario = saldoDisponible > 0 ? saldoDisponible / daysRemaining : 0;

  const porcentajeGastado = totalIngresado > 0 ? (totalGastado / totalIngresado) * 100 : 0;

  // Lo que ya está comprometido al arrancar el mes vs. lo que se va gastando día a día
  const comprometidoMes = totalTarjetas + totalSuscripciones;
  const gastoDiaADia = totalGastosDiarios + naftaUberMes;

  // Meta Uber: cuánto hay que facturar con Uber para cubrir todos los gastos del mes.
  // El sueldo y los otros ingresos cubren una parte; Uber cubre el resto.
  const ingresosSinUber = salarioFijo + totalIngresosFijo + totalIngresosVariables;
  const necesarioUber = Math.max(0, totalGastado - ingresosSinUber);
  const faltaUber = Math.max(0, necesarioUber - facturadoUberMes);
  const sobranteUber = Math.max(0, facturadoUberMes - necesarioUber);
  const uberPorDia = faltaUber / daysRemaining;
  const uberPorSemana = faltaUber / Math.max(1, daysRemaining / 7);
  const progresoUber = necesarioUber > 0 ? Math.min(100, (facturadoUberMes / necesarioUber) * 100) : 100;

  const formatter = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

  // Handlers — salary
  const handleSaveSalario = async () => {
    const val = Number(salarioInput);
    if (val >= 0) {
      await setSalario(val);
      setIsEditingSalario(false);
      toast.success("Salario guardado");
    }
  };

  // Handlers — ingresos add
  const handleAddIngreso = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoIngreso.monto) return;
    try {
      await addIngreso({
        fecha: getHoyArgentina(),
        monto: Number(nuevoIngreso.monto),
        descripcion: nuevoIngreso.descripcion || null,
        tipo: nuevoIngreso.tipo,
      });
      setNuevoIngreso({ monto: '', descripcion: '', tipo: nuevoIngreso.tipo });
      toast.success("Ingreso registrado");
    } catch {
      toast.error("Error al guardar");
    }
  };

  // Handlers — ingresos edit
  const openEditIngreso = (ing: Ingreso) => {
    setEditingIngreso(ing);
    setEditIngresoForm({ monto: String(ing.monto), descripcion: ing.descripcion || '', fecha: ing.fecha, tipo: ing.tipo });
  };

  const handleSaveIngreso = async () => {
    if (!editingIngreso) return;
    setSavingIngreso(true);
    try {
      await updateIngreso({
        ...editingIngreso,
        monto: Number(editIngresoForm.monto),
        descripcion: editIngresoForm.descripcion || null,
        fecha: editIngresoForm.fecha,
        tipo: editIngresoForm.tipo,
      });
      setEditingIngreso(null);
      toast.success("Ingreso actualizado");
    } catch {
      toast.error("Error al actualizar");
    } finally {
      setSavingIngreso(false);
    }
  };

  // Handlers — gastos add
  const handleAddGasto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoGasto.monto) return;
    try {
      await addGastoDiario({
        fecha: getHoyArgentina(),
        monto: Number(nuevoGasto.monto),
        categoria: nuevoGasto.categoria,
        descripcion: nuevoGasto.descripcion || null,
        medio_pago: nuevoGasto.medio_pago as any
      });
      setNuevoGasto({ ...nuevoGasto, monto: '', descripcion: '' });
      toast.success("Gasto registrado");
    } catch {
      toast.error("Error al guardar");
    }
  };

  // Handlers — gastos edit
  const openEditGasto = (g: GastoDiario) => {
    setEditingGasto(g);
    setEditGastoForm({ monto: String(g.monto), categoria: g.categoria, descripcion: g.descripcion || '', medio_pago: g.medio_pago, fecha: g.fecha });
  };

  const handleSaveGasto = async () => {
    if (!editingGasto) return;
    setSavingGasto(true);
    try {
      await updateGastoDiario({
        ...editingGasto,
        monto: Number(editGastoForm.monto),
        categoria: editGastoForm.categoria,
        descripcion: editGastoForm.descripcion || null,
        medio_pago: editGastoForm.medio_pago as GastoDiario['medio_pago'],
        fecha: editGastoForm.fecha,
      });
      setEditingGasto(null);
      toast.success("Gasto actualizado");
    } catch {
      toast.error("Error al actualizar");
    } finally {
      setSavingGasto(false);
    }
  };

  const handleSendMessage = async (msg: string) => {
    if (!msg.trim()) return;

    const newMsg = { role: 'user' as const, content: msg };
    setChatHistory(prev => [...prev, newMsg]);
    setChatInput('');
    setChatLoading(true);

    const contextData = {
      salarioFijo,
      ingresosVariablesMes: totalIngresosVariables,
      gastosDiariosMes: totalGastosDiarios,
      cuotasTarjetasMes: totalTarjetas,
      suscripcionesMes: totalSuscripciones,
      saldoDisponible,
      presupuestoSugeridoDiario: presupuestoDiario,
      diasRestantesDelMes: daysRemaining
    };

    try {
      const response = await chatWithFinanceAssistant(contextData, msg, chatHistory);
      setChatHistory(prev => [...prev, { role: 'assistant', content: response }]);
    } catch {
      toast.error("Error al contactar al asistente");
      setChatHistory(prev => prev.slice(0, -1));
    } finally {
      setChatLoading(false);
    }
  };

  if (loading && !configuracion) return <div className="p-8 text-center text-muted-foreground animate-pulse">Cargando módulos financieros...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20 animate-fade-in">
      <div className="flex items-center gap-3 mb-8">
        <div className="bg-primary/20 p-3 rounded-2xl border border-primary/30">
          <Wallet className="text-primary" size={28} />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-foreground">Mis Finanzas</h1>
          <p className="text-muted-foreground">Control total de ingresos y gastos diarios</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-secondary/50 p-1 rounded-xl">
        <button onClick={() => setActiveTab('presupuesto')} className={`flex-1 py-3 text-sm font-medium rounded-lg transition-all ${activeTab === 'presupuesto' ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:text-foreground'}`}>Presupuesto</button>
        <button onClick={() => setActiveTab('gastos')} className={`flex-1 py-3 text-sm font-medium rounded-lg transition-all ${activeTab === 'gastos' ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:text-foreground'}`}>Gastos del Día</button>
        <button onClick={() => setActiveTab('chat')} className={`flex-1 py-3 text-sm font-medium rounded-lg transition-all flex justify-center items-center gap-2 ${activeTab === 'chat' ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:text-foreground'}`}>
          <MessageSquare size={16} /> IA
        </button>
      </div>

      {/* TAB 1: PRESUPUESTO */}
      {activeTab === 'presupuesto' && (
        <div className="space-y-6 animate-fade-in">
          {/* Resumen Card */}
          <div className="glass-panel border-border p-6 relative overflow-hidden">
             <div className="absolute bottom-0 left-0 h-1 bg-border w-full">
                <div className={`h-full transition-all duration-1000 ${porcentajeGastado >= 90 ? 'bg-destructive' : porcentajeGastado >= 75 ? 'bg-orange-500' : 'bg-success'}`} style={{ width: `${Math.min(porcentajeGastado, 100)}%` }} />
             </div>

             <h2 className="text-xl font-bold mb-6 text-foreground flex items-center justify-between">
                Mes en Curso
                {porcentajeGastado >= 90 && <AlertCircle className="text-destructive animate-pulse" size={20} />}
             </h2>

             <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-6">
                <div className="bg-secondary/30 p-3 sm:p-4 rounded-xl border border-border/50">
                   <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Ingresado</p>
                   <p className="text-lg sm:text-xl font-bold text-success">{formatter.format(totalIngresado)}</p>
                </div>
                <div className="bg-secondary/30 p-3 sm:p-4 rounded-xl border border-border/50">
                   <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Gastado</p>
                   <p className="text-lg sm:text-xl font-bold text-destructive">{formatter.format(totalGastado)}</p>
                </div>
                <div className="bg-secondary/30 p-3 sm:p-4 rounded-xl border border-border/50">
                   <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Disponible</p>
                   <p className="text-lg sm:text-xl font-bold text-primary">{formatter.format(saldoDisponible)}</p>
                </div>
                <div className="bg-secondary/30 p-3 sm:p-4 rounded-xl border border-border/50">
                   <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Por Día</p>
                   <p className="text-lg sm:text-xl font-bold text-foreground">{formatter.format(presupuestoDiario)}</p>
                   <p className="text-[10px] text-muted-foreground mt-1">por {daysRemaining} días</p>
                </div>
             </div>

             {/* De qué está hecho lo gastado */}
             <div className="grid sm:grid-cols-2 gap-3 text-sm">
                <div className="bg-secondary/20 border border-border/50 rounded-lg px-4 py-3">
                   <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Ya comprometido al arrancar el mes</p>
                   <p className="font-bold text-foreground mt-0.5">{formatter.format(comprometidoMes)}</p>
                   <p className="text-xs text-muted-foreground">Tarjetas {formatter.format(totalTarjetas)} · Suscripciones y gastos del mes {formatter.format(totalSuscripciones)}</p>
                </div>
                <div className="bg-secondary/20 border border-border/50 rounded-lg px-4 py-3">
                   <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Día a día</p>
                   <p className="font-bold text-foreground mt-0.5">{formatter.format(gastoDiaADia)}</p>
                   <p className="text-xs text-muted-foreground">Gastos del día {formatter.format(totalGastosDiarios)} · Nafta {formatter.format(naftaUberMes)}</p>
                </div>
             </div>
          </div>

          {/* Meta Uber */}
          <div className="glass-panel border-border p-6">
             <div className="flex items-center justify-between gap-3 mb-4">
                <h3 className="text-lg font-bold flex items-center gap-2 text-foreground"><Car className="text-primary" size={20}/> Meta Uber del mes</h3>
                <Link to="/conductor" className="text-primary hover:underline text-sm whitespace-nowrap">Cargar en Conductor →</Link>
             </div>

             {necesarioUber === 0 ? (
                <p className="text-sm text-muted-foreground">
                   Tu sueldo ya cubre los gastos del mes. Lo que hagas con Uber es extra
                   {facturadoUberMes > 0 && <> (llevás <span className="font-semibold text-success">{formatter.format(facturadoUberMes)}</span>)</>}.
                </p>
             ) : faltaUber > 0 ? (
                <>
                   <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
                      <div>
                         <p className="text-xs uppercase tracking-widest text-muted-foreground">Te falta facturar</p>
                         <p className="text-3xl font-bold text-foreground">{formatter.format(faltaUber)}</p>
                      </div>
                      <div className="flex gap-4 text-sm">
                         <div>
                            <p className="text-xs text-muted-foreground">Por día</p>
                            <p className="font-semibold text-foreground">≈ {formatter.format(uberPorDia)}</p>
                         </div>
                         <div>
                            <p className="text-xs text-muted-foreground">Por semana</p>
                            <p className="font-semibold text-foreground">≈ {formatter.format(uberPorSemana)}</p>
                         </div>
                      </div>
                   </div>
                   <div className="h-2 bg-secondary rounded-full mt-4 overflow-hidden">
                      <div className="h-full bg-primary transition-all duration-700" style={{ width: `${progresoUber}%` }} />
                   </div>
                   <p className="text-xs text-muted-foreground mt-2">
                      Cargado {formatter.format(facturadoUberMes)} de {formatter.format(necesarioUber)} · tu sueldo no alcanza para todo y Uber cubre la diferencia
                   </p>
                </>
             ) : (
                <>
                   <p className="text-sm text-success font-semibold">¡Meta cumplida! Uber ya cubrió los gastos del mes.</p>
                   <p className="text-sm text-muted-foreground mt-1">Lo que facturaste de más ({formatter.format(sobranteUber)}) es lo que tenés disponible.</p>
                </>
             )}

             <p className="text-xs text-muted-foreground mt-4 border-t border-border/50 pt-3">
                No hace falta cargar todos los días: una vez por semana, cargá en Conductor el total que te muestra la app de Uber y la nafta de esa semana.
             </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass-panel border-border p-6">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-foreground"><DollarSign className="text-primary"/> Ingreso Fijo Mensual</h3>
              {isEditingSalario ? (
                 <div className="flex gap-2">
                    <input type="number" className="flex-1 bg-secondary/50 border border-border rounded-lg px-4 py-2 text-foreground"
                           placeholder="Ej: 800000" value={salarioInput} onChange={e => setSalarioInput(e.target.value)} />
                    <button onClick={handleSaveSalario} className="bg-primary text-primary-foreground px-4 py-2 rounded-lg font-medium">Guardar</button>
                    <button onClick={() => setIsEditingSalario(false)} className="text-muted-foreground px-4">Cancelar</button>
                 </div>
              ) : (
                 <div className="flex justify-between items-center bg-secondary/30 p-4 border border-border/50 rounded-xl">
                    <div>
                      <p className="text-sm text-muted-foreground">Sueldo · se suma solo cada mes</p>
                      <p className="text-2xl font-bold text-foreground">{formatter.format(salarioFijo)}</p>
                    </div>
                    <button onClick={() => { setSalarioInput(salarioFijo.toString()); setIsEditingSalario(true); }} className="text-primary hover:underline text-sm">Editar</button>
                 </div>
              )}
            </div>

            <div className="glass-panel border-border p-6">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-success"><TrendingUp className="text-success"/> Ingresos del Mes</h3>

              {/* Totales por tipo */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                <div className="bg-secondary/30 border border-border/50 rounded-lg p-3">
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Fijo extra</p>
                  <p className="text-base font-bold text-foreground">{formatter.format(totalIngresosFijo)}</p>
                </div>
                <div className="bg-secondary/30 border border-border/50 rounded-lg p-3">
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Variable extra</p>
                  <p className="text-base font-bold text-foreground">{formatter.format(totalIngresosVariable)}</p>
                </div>
                <Link to="/conductor" className="col-span-2 sm:col-span-1 bg-primary/5 border border-primary/30 rounded-lg p-3 hover:bg-primary/10 transition-colors">
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Uber (Conductor)</p>
                  <p className="text-base font-bold text-foreground">{formatter.format(facturadoUberMes)}</p>
                </Link>
              </div>

              {/* Formulario */}
              <form onSubmit={handleAddIngreso} className="space-y-2 mb-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setNuevoIngreso(f => ({ ...f, tipo: 'fijo' }))}
                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${nuevoIngreso.tipo === 'fijo' ? 'bg-primary/20 text-primary border border-primary/50' : 'bg-secondary border border-border text-muted-foreground'}`}
                  >
                    Fijo
                  </button>
                  <button
                    type="button"
                    onClick={() => setNuevoIngreso(f => ({ ...f, tipo: 'variable' }))}
                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${nuevoIngreso.tipo === 'variable' ? 'bg-success/20 text-success border border-success/50' : 'bg-secondary border border-border text-muted-foreground'}`}
                  >
                    Variable
                  </button>
                  <input type="number" placeholder="Monto" className="flex-1 min-w-0 bg-secondary/50 border border-border rounded-lg px-3 py-2 text-sm text-foreground" value={nuevoIngreso.monto} onChange={e => setNuevoIngreso({...nuevoIngreso, monto: e.target.value})} required />
                </div>
                <div className="flex gap-2">
                  <input type="text" placeholder="Ej: Aguinaldo, venta, changa..." className="flex-1 min-w-0 bg-secondary/50 border border-border rounded-lg px-3 py-2 text-sm text-foreground" value={nuevoIngreso.descripcion} onChange={e => setNuevoIngreso({...nuevoIngreso, descripcion: e.target.value})} />
                  <button type="submit" className="bg-success text-success-foreground p-2 rounded-lg"><Plus size={20}/></button>
                </div>
                <p className="text-[11px] text-muted-foreground">Uber no se carga acá: va en Conductor, así no se suma dos veces.</p>
              </form>

              <div className="space-y-2 max-h-48 overflow-y-auto">
                {ingresosDelMes.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No hay ingresos registrados este mes</p>
                ) : (
                  ingresosDelMes.map(ing => (
                    <div key={ing.id}>
                      {editingIngreso?.id === ing.id ? (
                        <div className="p-3 bg-primary/5 border border-primary/20 rounded-lg space-y-2">
                          <div className="flex gap-2">
                            <button type="button" onClick={() => setEditIngresoForm(f => ({ ...f, tipo: 'fijo' }))} className={`px-2 py-1.5 rounded text-xs ${editIngresoForm.tipo === 'fijo' ? 'bg-primary/20 text-primary border border-primary/50' : 'bg-secondary border border-border text-muted-foreground'}`}>Fijo</button>
                            <button type="button" onClick={() => setEditIngresoForm(f => ({ ...f, tipo: 'variable' }))} className={`px-2 py-1.5 rounded text-xs ${editIngresoForm.tipo === 'variable' ? 'bg-success/20 text-success border border-success/50' : 'bg-secondary border border-border text-muted-foreground'}`}>Variable</button>
                            <input
                              type="number"
                              className="flex-1 bg-secondary/50 border border-border rounded-lg px-3 py-1.5 text-sm text-foreground"
                              placeholder="Monto"
                              value={editIngresoForm.monto}
                              onChange={e => setEditIngresoForm(f => ({ ...f, monto: e.target.value }))}
                            />
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              className="flex-1 bg-secondary/50 border border-border rounded-lg px-3 py-1.5 text-sm text-foreground"
                              placeholder="Descripción"
                              value={editIngresoForm.descripcion}
                              onChange={e => setEditIngresoForm(f => ({ ...f, descripcion: e.target.value }))}
                            />
                            <input
                              type="date"
                              className="w-36 bg-secondary/50 border border-border rounded-lg px-3 py-1.5 text-sm text-foreground [color-scheme:dark]"
                              value={editIngresoForm.fecha}
                              onChange={e => setEditIngresoForm(f => ({ ...f, fecha: e.target.value }))}
                            />
                          </div>
                          <div className="flex gap-2 justify-end">
                            <button onClick={handleSaveIngreso} disabled={savingIngreso} className="bg-success text-success-foreground px-3 py-1.5 rounded-lg text-sm flex items-center gap-1 disabled:opacity-50">
                              <Check size={14}/> Guardar
                            </button>
                            <button onClick={() => setEditingIngreso(null)} className="text-muted-foreground px-3 py-1.5 rounded-lg hover:text-foreground text-sm flex items-center gap-1">
                              <X size={14}/> Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex justify-between items-center text-sm p-3 bg-card border border-border rounded-lg group">
                           <div className="flex items-center gap-2">
                             <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${ing.tipo === 'fijo' ? 'bg-primary/10 text-primary border-primary/30' : 'bg-success/10 text-success border-success/30'}`}>
                               {ing.tipo === 'fijo' ? 'Fijo' : 'Variable'}
                             </span>
                             <div>
                               <p className="font-medium text-foreground">{formatter.format(ing.monto)}</p>
                               <p className="text-xs text-muted-foreground">{ing.descripcion || 'Sin descripción'} • {formatFechaCorta(ing.fecha)}</p>
                             </div>
                           </div>
                           <div className="flex gap-1">
                             <button onClick={() => openEditIngreso(ing)} title="Editar" aria-label="Editar ingreso" className="text-muted-foreground hover:text-primary p-2 rounded"><Pencil size={16}/></button>
                             <button onClick={() => { if (confirm(`¿Borrar el ingreso de ${formatter.format(ing.monto)}?`)) deleteIngreso(ing.id); }} title="Borrar" aria-label="Borrar ingreso" className="text-muted-foreground hover:text-destructive p-2 rounded"><Trash2 size={16}/></button>
                           </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: GASTOS DIARIOS */}
      {activeTab === 'gastos' && (
        <div className="space-y-6 animate-fade-in">
           <div className="glass-panel border-border p-6">
              <h2 className="text-xl font-bold mb-1 text-foreground flex items-center gap-2"><TrendingDown className="text-destructive"/> Registrar Gasto</h2>
              <p className="text-xs text-muted-foreground mb-6">
                Acá va lo que pagás en efectivo o por transferencia en el día (comida, súper, etc.). Lo que pagás con tarjeta va en Nuevo Gasto, y la nafta de Uber en Conductor.
              </p>
              <form onSubmit={handleAddGasto} className="space-y-4">
                 <div className="grid grid-cols-2 gap-4">
                   <div>
                     <label className="text-xs text-muted-foreground">Monto</label>
                     <input type="number" className="w-full bg-secondary/50 border border-border rounded-lg px-4 py-2 mt-1 text-foreground" placeholder="0" value={nuevoGasto.monto} onChange={e => setNuevoGasto({...nuevoGasto, monto: e.target.value})} required />
                   </div>
                   <div>
                     <label className="text-xs text-muted-foreground">Categoría</label>
                     <select className="w-full bg-secondary/50 border border-border rounded-lg px-4 py-2 mt-1 text-foreground" value={nuevoGasto.categoria} onChange={e => setNuevoGasto({...nuevoGasto, categoria: e.target.value})}>
                       {CATEGORIES.map(c => <option key={c} value={c} className="bg-card">{c}</option>)}
                     </select>
                   </div>
                 </div>
                 <div className="grid grid-cols-[1fr_auto] gap-4">
                   <div>
                     <label className="text-xs text-muted-foreground">Descripción (Opcional)</label>
                     <input type="text" className="w-full bg-secondary/50 border border-border rounded-lg px-4 py-2 mt-1 text-foreground" placeholder="Ej: Kiosco, Panadería..." value={nuevoGasto.descripcion} onChange={e => setNuevoGasto({...nuevoGasto, descripcion: e.target.value})} />
                   </div>
                   <div>
                     <label className="text-xs text-muted-foreground block mb-1">Medio</label>
                     <div className="flex gap-2">
                       <button type="button" onClick={() => setNuevoGasto({...nuevoGasto, medio_pago: 'efectivo'})} className={`px-4 py-2 rounded-lg text-sm transition-colors ${nuevoGasto.medio_pago === 'efectivo' ? 'bg-primary/20 text-primary border border-primary/50' : 'bg-secondary border border-border text-muted-foreground'}`}>Cash</button>
                       <button type="button" onClick={() => setNuevoGasto({...nuevoGasto, medio_pago: 'transferencia'})} className={`px-4 py-2 rounded-lg text-sm transition-colors ${nuevoGasto.medio_pago === 'transferencia' ? 'bg-primary/20 text-primary border border-primary/50' : 'bg-secondary border border-border text-muted-foreground'}`}>Transf</button>
                     </div>
                   </div>
                 </div>
                 <button type="submit" className="w-full bg-destructive/10 text-destructive border border-destructive/20 hover:bg-destructive hover:text-white transition-colors py-3 rounded-lg font-medium mt-2">
                   Agregar Gasto
                 </button>
              </form>
           </div>

           <div className="glass-panel border-border p-6">
              <h3 className="text-lg font-bold mb-4 text-foreground">Gastos del Mes</h3>
              <div className="space-y-3">
                 {gastosDiariosDelMes.length === 0 ? (
                   <p className="text-center text-muted-foreground py-8">Aún no registraste gastos este mes</p>
                 ) : (
                   gastosDiariosDelMes.map(g => (
                     <div key={g.id}>
                       {editingGasto?.id === g.id ? (
                         <div className="p-4 bg-primary/5 border border-primary/20 rounded-xl space-y-3 animate-fade-in">
                           <div className="grid grid-cols-2 gap-3">
                             <div>
                               <label className="text-xs text-muted-foreground">Monto</label>
                               <input type="number" className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2 mt-1 text-foreground text-sm" value={editGastoForm.monto} onChange={e => setEditGastoForm(f => ({ ...f, monto: e.target.value }))} />
                             </div>
                             <div>
                               <label className="text-xs text-muted-foreground">Categoría</label>
                               <select className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2 mt-1 text-foreground text-sm" value={editGastoForm.categoria} onChange={e => setEditGastoForm(f => ({ ...f, categoria: e.target.value }))}>
                                 {CATEGORIES.map(c => <option key={c} value={c} className="bg-card">{c}</option>)}
                               </select>
                             </div>
                           </div>
                           <div className="grid grid-cols-2 gap-3">
                             <div>
                               <label className="text-xs text-muted-foreground">Descripción</label>
                               <input type="text" className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2 mt-1 text-foreground text-sm" value={editGastoForm.descripcion} onChange={e => setEditGastoForm(f => ({ ...f, descripcion: e.target.value }))} />
                             </div>
                             <div>
                               <label className="text-xs text-muted-foreground">Fecha</label>
                               <input type="date" className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2 mt-1 text-foreground text-sm [color-scheme:dark]" value={editGastoForm.fecha} onChange={e => setEditGastoForm(f => ({ ...f, fecha: e.target.value }))} />
                             </div>
                           </div>
                           <div className="flex gap-2 items-center">
                             <button type="button" onClick={() => setEditGastoForm(f => ({ ...f, medio_pago: 'efectivo' }))} className={`px-3 py-1.5 rounded-lg text-xs transition-colors ${editGastoForm.medio_pago === 'efectivo' ? 'bg-primary/20 text-primary border border-primary/50' : 'bg-secondary border border-border text-muted-foreground'}`}>Cash</button>
                             <button type="button" onClick={() => setEditGastoForm(f => ({ ...f, medio_pago: 'transferencia' }))} className={`px-3 py-1.5 rounded-lg text-xs transition-colors ${editGastoForm.medio_pago === 'transferencia' ? 'bg-primary/20 text-primary border border-primary/50' : 'bg-secondary border border-border text-muted-foreground'}`}>Transf</button>
                             <div className="flex gap-2 ml-auto">
                               <button onClick={handleSaveGasto} disabled={savingGasto} className="bg-success text-success-foreground px-4 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5 disabled:opacity-50">
                                 <Check size={14}/> {savingGasto ? 'Guardando...' : 'Guardar'}
                               </button>
                               <button onClick={() => setEditingGasto(null)} className="bg-secondary text-muted-foreground px-4 py-1.5 rounded-lg text-sm hover:text-foreground flex items-center gap-1.5">
                                 <X size={14}/> Cancelar
                               </button>
                             </div>
                           </div>
                         </div>
                       ) : (
                         <div className="flex justify-between items-center p-3 bg-secondary/30 border border-border/50 rounded-xl hover:bg-secondary/50 transition-colors group">
                            <div className="flex flex-col">
                               <span className="font-medium text-foreground">{g.categoria}</span>
                               <span className="text-xs text-muted-foreground">{g.descripcion || g.medio_pago} • {formatFechaCorta(g.fecha)}</span>
                            </div>
                            <div className="flex items-center gap-3">
                               <span className="font-bold text-destructive">{formatter.format(g.monto)}</span>
                               <div className="flex gap-1">
                                 <button onClick={() => openEditGasto(g)} title="Editar" aria-label="Editar gasto" className="text-muted-foreground hover:text-primary p-2 rounded"><Pencil size={16}/></button>
                                 <button onClick={() => { if (confirm(`¿Borrar el gasto de ${formatter.format(g.monto)}?`)) deleteGastoDiario(g.id); }} title="Borrar" aria-label="Borrar gasto" className="text-muted-foreground hover:text-destructive p-2 rounded"><Trash2 size={16}/></button>
                               </div>
                            </div>
                         </div>
                       )}
                     </div>
                   ))
                 )}
              </div>
           </div>
        </div>
      )}

      {/* TAB 3: CHAT IA */}
      {activeTab === 'chat' && (
        <div className="glass-panel border-border p-4 flex flex-col h-[600px] animate-fade-in relative z-10 overflow-hidden">
           <div className="mb-4 space-y-3 shrink-0">
             <div className="flex items-center gap-2 text-primary font-bold">
               <MessageSquare size={20} /> Asesor IA
             </div>
             <div className="flex flex-wrap gap-2">
               <button onClick={() => handleSendMessage("¿Cómo voy este mes?")} className="text-xs bg-secondary hover:bg-primary/20 text-foreground border border-border px-3 py-1.5 rounded-full transition-colors whitespace-nowrap">📊 ¿Cómo voy este mes?</button>
               <button onClick={() => handleSendMessage("¿En qué estoy gastando de más?")} className="text-xs bg-secondary hover:bg-primary/20 text-foreground border border-border px-3 py-1.5 rounded-full transition-colors whitespace-nowrap">💸 ¿En qué gasto de más?</button>
               <button onClick={() => handleSendMessage("¿Cuánto puedo gastar hoy?")} className="text-xs bg-secondary hover:bg-primary/20 text-foreground border border-border px-3 py-1.5 rounded-full transition-colors whitespace-nowrap">💰 Presupuesto de hoy</button>
               <button onClick={() => handleSendMessage("Dame consejos de ahorro")} className="text-xs bg-secondary hover:bg-primary/20 text-foreground border border-border px-3 py-1.5 rounded-full transition-colors whitespace-nowrap">💡 Consejos reales</button>
             </div>
           </div>

           <div className="flex-1 overflow-y-auto space-y-4 pr-2 mb-4 scrollbar-hide flex flex-col">
              {chatHistory.length === 0 && (
                 <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground opacity-50">
                    <MessageSquare size={48} className="mb-4" />
                    <p>Soy tu asesor financiero personal.</p>
                    <p className="text-sm">Tengo acceso a tus números. Preguntame lo que quieras.</p>
                 </div>
              )}
              {chatHistory.map((msg, i) => (
                 <div key={i} className={`flex max-w-[85%] ${msg.role === 'user' ? 'self-end bg-primary/20 border-primary/30 text-foreground ml-auto' : 'self-start bg-secondary/80 border-border text-foreground mr-auto'} border p-3 rounded-2xl ${msg.role === 'user' ? 'rounded-br-sm' : 'rounded-bl-sm'}`}>
                    <div className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</div>
                 </div>
              ))}
              {chatLoading && (
                 <div className="self-start bg-secondary/50 border border-border p-3 rounded-2xl rounded-bl-sm flex gap-2">
                   <div className="w-2 h-2 bg-primary animate-bounce rounded-full" style={{ animationDelay: '0ms' }} />
                   <div className="w-2 h-2 bg-primary animate-bounce rounded-full" style={{ animationDelay: '150ms' }} />
                   <div className="w-2 h-2 bg-primary animate-bounce rounded-full" style={{ animationDelay: '300ms' }} />
                 </div>
              )}
           </div>

           <div className="shrink-0 pt-2 border-t border-border">
             <form onSubmit={(e) => { e.preventDefault(); handleSendMessage(chatInput); }} className="flex gap-2">
               <input
                 type="text"
                 value={chatInput}
                 onChange={e => setChatInput(e.target.value)}
                 placeholder="Escribe tu pregunta..."
                 className="flex-1 bg-secondary border border-border rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                 disabled={chatLoading}
               />
               <button type="submit" disabled={chatLoading || !chatInput.trim()} className="bg-primary hover:bg-primary/90 disabled:opacity-50 text-white p-3 rounded-xl transition-colors">
                 <Send size={20} className="ml-0.5" />
               </button>
             </form>
           </div>
        </div>
      )}

    </div>
  );
}

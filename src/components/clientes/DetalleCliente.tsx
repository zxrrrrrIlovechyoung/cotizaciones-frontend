import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import type { ClienteRegistrado } from '@/data/clientes'
import { dinero } from '@/data/cotizaciones'
import { eliminarCliente, obtenerHistorialCliente } from '@/services/clientes'

const formatoFecha = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeZone: 'America/Mexico_City' })

export default function DetalleCliente({ cliente, onEliminado }: { cliente: ClienteRegistrado; onEliminado?: () => void }) {
  const [historial, setHistorial] = useState<Awaited<ReturnType<typeof obtenerHistorialCliente>>>()
  const [error, setError] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [eliminando, setEliminando] = useState(false)
  const [errorEliminar, setErrorEliminar] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    obtenerHistorialCliente(cliente.idCliente, controller.signal).then((datos) => {
      if (!controller.signal.aborted) setHistorial(datos)
    }).catch(() => {
      if (!controller.signal.aborted) setError(true)
    })
    return () => controller.abort()
  }, [cliente.idCliente])

  const tieneCotizaciones = (historial?.cotizaciones?.length ?? 0) > 0

  const eliminar = async () => {
    setEliminando(true)
    setErrorEliminar('')
    try {
      await eliminarCliente(cliente.idCliente)
      setConfirmar(false)
      onEliminado?.()
    } catch (err) {
      setConfirmar(false)
      setErrorEliminar(
        axios.isAxiosError(err) && err.response?.status === 409
          ? 'No se puede eliminar: el cliente todavía tiene cotizaciones asociadas.'
          : 'No se pudo eliminar el cliente. Intenta de nuevo.',
      )
    } finally {
      setEliminando(false)
    }
  }

  const cotizaciones = historial?.cotizaciones
  const ultima = cotizaciones?.[0]
  const datos = [
    ['Fecha de alta', historial ? formatoFecha.format(new Date(historial.fechaAlta)) : '—'],
    ['RFC', cliente.rfc || 'Sin RFC'],
    ['Contacto', cliente.atencionA || 'Sin contacto asignado'],
    ['Correo electrónico', cliente.correoContacto || 'Sin correo'],
    ['Teléfono', cliente.telefonoContacto || 'Sin teléfono'],
    ['Última cotización', ultima ? formatoFecha.format(new Date(ultima.fechaCreacion)) : cotizaciones ? 'Sin cotizaciones' : '—'],
  ]

  return (
    <div className="ws">
      <div className="ws__body cliente-detalle">
        <section className="panel" aria-labelledby="cliente-datos-titulo">
          <h3 id="cliente-datos-titulo">Datos del cliente</h3>
          <dl className="cliente-ficha__datos">
            {datos.map(([etiqueta, valor]) => <div key={etiqueta}><dt>{etiqueta}</dt><dd>{valor}</dd></div>)}
          </dl>
          <div className="cliente-detalle__acciones">
            <button type="button" className="btn btn--peligro"
              disabled={!historial || tieneCotizaciones || eliminando}
              title={tieneCotizaciones ? 'No se puede eliminar un cliente con cotizaciones asociadas' : undefined}
              onClick={() => { setErrorEliminar(''); setConfirmar(true) }}>
              <i className="mdi mdi-trash-can-outline" aria-hidden="true" /> Eliminar cliente
            </button>
            {tieneCotizaciones && <p className="cliente-detalle__nota">Este cliente tiene cotizaciones asociadas. Elimínalas o archívalas antes de poder borrarlo.</p>}
            {errorEliminar && <p role="alert" className="form__error">{errorEliminar}</p>}
          </div>
        </section>
        <section className="panel" aria-labelledby="cliente-cotizaciones-titulo">
          <h3 id="cliente-cotizaciones-titulo">Historial de cotizaciones{cotizaciones && ` (${cotizaciones.length})`}</h3>
          {error ? <p role="alert">No se pudo cargar el historial de cotizaciones.</p>
            : !cotizaciones ? <p role="status">Cargando cotizaciones…</p>
            : cotizaciones.length === 0 ? <p>Este cliente todavía no tiene cotizaciones.</p>
            : <ul className="cliente-detalle__historial">
                {cotizaciones.map((cotizacion, indice) => (
                  <li key={cotizacion.id}>
                    <Link className="cliente-detalle__cotizacion" to="/cotizaciones" state={{ cotizacionId: cotizacion.id }}>
                      <strong>Folio {cotizacion.folio}</strong>
                      <time dateTime={cotizacion.fechaCreacion}>{formatoFecha.format(new Date(cotizacion.fechaCreacion))}</time>
                      <span>{dinero(cotizacion.total, cotizacion.moneda)} {cotizacion.moneda}</span>
                      <span>{[indice === 0 && 'Más reciente', cotizacion.archivada && 'Archivada'].filter(Boolean).join(' · ')}</span>
                    </Link>
                  </li>
                ))}
              </ul>}
        </section>
        {historial && historial.foliosEliminados.length > 0 && (
          <section className="panel" aria-labelledby="cliente-eliminadas-titulo">
            <h3 id="cliente-eliminadas-titulo">Folios eliminados</h3>
            <ul className="cliente-detalle__folios">
              {historial.foliosEliminados.map((folio) => <li key={folio}>Folio {folio}</li>)}
            </ul>
          </section>
        )}
      </div>
      {confirmar && (
        <div className="modal" onClick={() => setConfirmar(false)}>
          <div className="modal__caja" onClick={(e) => e.stopPropagation()}>
            <div className="modal__icono"><i className="mdi mdi-trash-can-outline" /></div>
            <div className="modal__titulo">¿Eliminar este cliente?</div>
            <div className="modal__texto"><strong>{cliente.nombreComercial}</strong> se quitará del directorio. Esta acción no se puede deshacer.</div>
            <div className="modal__acciones">
              <button type="button" className="ui-btn" disabled={eliminando} onClick={() => setConfirmar(false)}>Cancelar</button>
              <button type="button" className="ui-btn modal__borrar" disabled={eliminando} onClick={eliminar}>{eliminando ? 'Eliminando…' : 'Sí, eliminar'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

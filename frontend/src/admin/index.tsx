import { createBrowserRouter } from 'react-router'
import { criarClienteDeConsultas } from '../api/consultas'
import { Aplicacao } from '../gestao/Aplicacao'
import { rotas } from './rotas'
import { ligarAcesso } from '../gestao/sessao'
import './admin.css'

// Fora do componente: um só de cada, mesmo que o React monte a tela duas vezes.
const cliente = criarClienteDeConsultas()
const roteador = createBrowserRouter(rotas)
ligarAcesso(cliente)

export default function Admin() {
  return <Aplicacao cliente={cliente} roteador={roteador} />
}

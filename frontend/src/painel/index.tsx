import { createBrowserRouter } from 'react-router'
import { criarClienteDeConsultas } from '../api/consultas'
import { Aplicacao } from './Aplicacao'
import { rotas } from './rotas'
import { ligarAcesso } from './sessao'

// Fora do componente: um só de cada, mesmo que o React monte a tela duas vezes.
const cliente = criarClienteDeConsultas()
const roteador = createBrowserRouter(rotas)
ligarAcesso(cliente)

export default function Painel() {
  return <Aplicacao cliente={cliente} roteador={roteador} />
}

package br.com.horto.clube;

import org.springframework.data.jpa.repository.JpaRepository;

/** O id é o da loja. */
interface ClubeRepositorio extends JpaRepository<Clube, Long> {}

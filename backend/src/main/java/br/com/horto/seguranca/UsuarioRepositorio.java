package br.com.horto.seguranca;

import br.com.horto.comum.sessao.Papel;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

/** Cada gravação tem transação própria: a recusa do login não pode desfazer a contagem do erro. */
interface UsuarioRepositorio extends JpaRepository<Usuario, Long> {

    Optional<Usuario> findByEmail(String email);

    Optional<Usuario> findByLojaId(long lojaId);

    List<Usuario> findByLojaIdIn(Collection<Long> lojaIds);

    boolean existsByPapel(Papel papel);

    boolean existsByEmail(String email);

    /** O MySQL aplica da esquerda para a direita: o bloqueio precisa vir antes da soma. */
    @Transactional
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = "update usuario set bloqueado_ate = if(tentativas + 1 >= :maximo, :ate, bloqueado_ate), "
            + "tentativas = tentativas + 1 where id = :id", nativeQuery = true)
    void somarErro(long id, int maximo, Instant ate);

    @Transactional
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = "update usuario set tentativas = 0, bloqueado_ate = null where id = :id", nativeQuery = true)
    void zerarErros(long id);

    @Transactional
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = "update usuario set senha_hash = :hash, trocar_senha = :trocar, tentativas = 0, "
            + "bloqueado_ate = null where id = :id", nativeQuery = true)
    void trocarSenha(long id, String hash, boolean trocar);

    @Transactional
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = "update usuario set email = :email where loja_id = :lojaId", nativeQuery = true)
    int alterarEmail(long lojaId, String email);
}

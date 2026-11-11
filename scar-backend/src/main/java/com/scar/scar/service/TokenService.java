package com.scar.scar.service;

import com.scar.scar.dto.TokenTreeDTO;
import com.scar.scar.model.Token;
import com.scar.scar.model.TokenStatus;
import com.scar.scar.repository.TokenRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
public class TokenService {

    private final TokenRepository tokenRepository;

    public TokenService(TokenRepository tokenRepository) {
        this.tokenRepository = tokenRepository;
    }

    // 🟢 1) Gera token raiz
    public Token generateRootToken() {
        Token token = new Token();
        token.setValue(UUID.randomUUID().toString());
        // status/createdAt podem nascer via @PrePersist no Token,
        // mas setar explicitamente não faz mal se você preferir:
        token.setStatus(TokenStatus.ACTIVE);
        return tokenRepository.save(token);
    }

    // 🟢 2) Usa token existente e gera filho
    public Token useToken(String value, String ip) {
        Token parent = tokenRepository.findByValue(value)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Token não encontrado"));

        if (parent.getStatus() != TokenStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Token não está ativo (status=" + parent.getStatus() + ")");
        }

        Token child = new Token();
        child.setValue(UUID.randomUUID().toString());
        child.setOwnerIp(ip);
        child.setParentToken(parent);
        child.setStatus(TokenStatus.ACTIVE);

        return tokenRepository.save(child);
    }

    // 🟢 3) Revogar token (não apaga; só muda status)
    public void revokeToken(String value, String reason) {
        Token token = tokenRepository.findByValue(value)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Token não encontrado"));

        if (token.getStatus() == TokenStatus.REVOKED) {
            // opcional: idempotente
            return;
        }

        token.setStatus(TokenStatus.REVOKED);
        token.setRevokedAt(LocalDateTime.now());
        token.setRevokedReason(reason);

        tokenRepository.save(token);
    }

    // 🟢 4) Consultar token
    public Token getToken(String value) {
        return tokenRepository.findByValue(value)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Token não encontrado"));
    }

    // 🟢 5) Consultar status
    public TokenStatus getTokenStatus(String value) {
        return getToken(value).getStatus();
    }

    // 🟢 6) Árvore do token (sobe até a raiz e devolve DTO hierárquico)
    public TokenTreeDTO getTokenTree(String value) {
        Token node = tokenRepository.findByValue(value)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Token não encontrado"));

        // sobe até raiz (um token sem parentToken)
        while (node.getParentToken() != null) {
            node = node.getParentToken();
        }

        return buildTree(node, 0);
    }

    private TokenTreeDTO buildTree(Token token, int depth) {
        TokenTreeDTO dto = new TokenTreeDTO(
                token.getValue(),
                token.getCreatedAt(),
                depth
        );

        for (Token child : token.getChildren()) {
            dto.addChild(buildTree(child, depth + 1));
        }

        return dto;
    }
}

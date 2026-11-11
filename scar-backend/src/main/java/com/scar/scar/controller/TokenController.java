package com.scar.scar.controller;

import com.scar.scar.dto.TokenTreeDTO;
import com.scar.scar.model.Token;
import com.scar.scar.model.TokenStatus;
import com.scar.scar.service.TokenService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/tokens")
public class TokenController {

    private final TokenService tokenService;

    public TokenController(TokenService tokenService) {
        this.tokenService = tokenService;
    }

    // ✅ Criar token raiz (POST, correto)
    @PostMapping("/new")
    public Token createRootToken() {
        return tokenService.generateRootToken();
    }

    // ✅ Usar token (gera filho)
    @PostMapping("/use")
    public Token useToken(@RequestParam String value,
                          @RequestParam String ip) {
        return tokenService.useToken(value, ip);
    }

    // ✅ Revogar token
    @PostMapping("/revoke")
    public void revokeToken(@RequestParam String value,
                            @RequestParam String reason) {
        tokenService.revokeToken(value, reason);
    }

    // ✅ Informações completas do token
    @GetMapping("/info")
    public Token getTokenInfo(@RequestParam String value) {
        return tokenService.getToken(value);
    }

    // ✅ Status REAL do token
    @GetMapping("/status")
    public TokenStatus getTokenStatus(@RequestParam String value) {
        return tokenService.getToken(value).getStatus();
    }

    // ✅ Árvore de descendência
    @GetMapping("/tree")
    public TokenTreeDTO getTree(@RequestParam String value) {
        return tokenService.getTokenTree(value);
    }
}

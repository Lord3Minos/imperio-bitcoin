package br.com.imperiobitcoin.editorial;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/editorial")
class IdentityController {
    private final SessionAuthority sessions;
    private final Institution institution;
    IdentityController(SessionAuthority sessions, Institution institution) {
        this.sessions = sessions;
        this.institution = institution;
    }
    @GetMapping("/me")
    Institution.Member me(@RequestHeader(value = "Authorization", required = false) String authorization) {
        return institution.member(sessions.verify(authorization));
    }
}

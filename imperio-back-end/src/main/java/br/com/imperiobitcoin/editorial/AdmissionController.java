package br.com.imperiobitcoin.editorial;

import java.util.UUID;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/editorial")
class AdmissionController {
    private final Admission admission;
    private final SessionAuthority sessions;
    private final Institution institution;
    private final EditorialData data;
    AdmissionController(
        Admission admission, SessionAuthority sessions, Institution institution, EditorialData data) {
        this.admission = admission;
        this.sessions = sessions;
        this.institution = institution;
        this.data = data;
    }
    @GetMapping("/admission/notices")
    Object notices() {
        return admission.notices();
    }

    @GetMapping("/areas")
    Object areas() {
        return data.rows("SELECT id,label FROM competence_areas ORDER BY label");
    }

    @PostMapping("/admin/notices")
    Object notice(
        @RequestHeader(value = "Authorization", required = false) String token, @RequestBody JsonNode body) {
        var who = sessions.verify(token);
        return admission.notice(who, body, null);
    }

    @PutMapping("/admin/notices/{id}")
    Object updateNotice(@RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable UUID id, @RequestBody JsonNode body) {
        var who = sessions.verify(token);
        return admission.notice(who, body, id);
    }

    @PostMapping("/admission/applications")
    Object apply(
        @RequestHeader(value = "Authorization", required = false) String token, @RequestBody JsonNode body) {
        var who = sessions.verify(token);
        return admission.apply(who, body);
    }

    @GetMapping("/admission/applications/me")
    Object mine(@RequestHeader(value = "Authorization", required = false) String token) {
        var who = sessions.verify(token);
        return admission.applications(who, false);
    }

    @GetMapping("/admin/applications")
    Object applications(@RequestHeader(value = "Authorization", required = false) String token) {
        var who = sessions.verify(token);
        return admission.applications(who, true);
    }

    @PostMapping("/admin/applications/{id}/approve")
    Object approve(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable UUID id,
        @RequestBody(required = false) JsonNode body) {
        var who = sessions.verify(token);
        return admission.decide(who, id, "APPROVED", body);
    }

    @PostMapping("/admin/applications/{id}/reject")
    Object reject(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable UUID id) {
        var who = sessions.verify(token);
        return admission.decide(who, id, "REJECTED", null);
    }

    @PostMapping("/admission/applications/{id}/withdraw")
    Object withdraw(
        @RequestHeader(value = "Authorization", required = false) String token, @PathVariable UUID id) {
        var who = sessions.verify(token);
        return admission.decide(who, id, "WITHDRAWN", null);
    }

    @PostMapping("/admin/invites")
    Object invite(
        @RequestHeader(value = "Authorization", required = false) String token, @RequestBody JsonNode body) {
        var who = sessions.verify(token);
        return admission.invite(who, body);
    }

    @PostMapping("/admission/invites/redeem")
    Object redeem(
        @RequestHeader(value = "Authorization", required = false) String token, @RequestBody JsonNode body) {
        var who = sessions.verify(token);
        return admission.redeem(who, body);
    }

    @PostMapping("/admin/invites/{id}/revoke")
    Object revokeInvite(
        @RequestHeader(value = "Authorization", required = false) String token, @PathVariable UUID id) {
        var who = sessions.verify(token);
        return admission.manage(who, "INVITE_REVOKED", id, null);
    }

    @PostMapping("/admin/credentials/{id}/revoke")
    Object revokeCredential(
        @RequestHeader(value = "Authorization", required = false) String token, @PathVariable UUID id) {
        var who = sessions.verify(token);
        return admission.manage(who, "CREDENTIAL_REVOKED", id, null);
    }

    @PutMapping("/admin/credentials/{id}/areas")
    Object setAreas(@RequestHeader(value = "Authorization", required = false) String token, @PathVariable UUID id,
        @RequestBody JsonNode body) {
        var who = sessions.verify(token);
        return admission.manage(who, "CREDENTIAL_AREAS", id, body);
    }

    @GetMapping("/admin/credentials")
    Object credentials(@RequestHeader(value = "Authorization", required = false) String token) {
        var who = sessions.verify(token);
        institution.member(who).admin();
        var members = data.rows(
            "SELECT c.account_id,p.public_name,c.rank_name FROM editorial_credentials c JOIN author_profiles p ON "
            + "p.account_id=c.account_id WHERE c.rank_name='CENTURIO' ORDER BY p.public_name");
        for (var member : members)
            member.set("areas",
                data.json.valueToTree(
                    data.db.queryForList("SELECT area FROM credential_areas WHERE account_id=? ORDER BY area",
                        String.class, member.path("account_id").asString())));
        return members;
    }

    @GetMapping("/admin/invites")
    Object invites(@RequestHeader(value = "Authorization", required = false) String token) {
        var who = sessions.verify(token);
        institution.member(who).admin();
        return data.rows("SELECT id,issuer,issued_at,expires_at,revoked,remaining,max_uses,areas FROM "
                         + "editorial_invites ORDER BY issued_at DESC");
    }
}

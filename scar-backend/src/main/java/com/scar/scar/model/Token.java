package com.scar.scar.model;

import com.fasterxml.jackson.annotation.JsonBackReference;
import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
public class Token {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "token_value", unique = true, nullable = false)
    private String value;

    private String ownerUser;
    private String ownerIp;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_token_id")
    @JsonBackReference
    private Token parentToken;

    @OneToMany(mappedBy = "parentToken", cascade = CascadeType.ALL, orphanRemoval = false)
    @JsonManagedReference
    private List<Token> children = new ArrayList<>();

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    // 🟢 PRIORIDADE 1 — STATUS DO TOKEN (estado explícito)
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TokenStatus status;

    private LocalDateTime revokedAt;
    private String revokedReason;

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) this.createdAt = LocalDateTime.now();
        if (this.status == null) this.status = TokenStatus.ACTIVE;
    }

    /* =====================
       Getters e Setters
       ===================== */

    public Long getId() { return id; }

    public String getValue() { return value; }
    public void setValue(String value) { this.value = value; }

    public String getOwnerUser() { return ownerUser; }
    public void setOwnerUser(String ownerUser) { this.ownerUser = ownerUser; }

    public String getOwnerIp() { return ownerIp; }
    public void setOwnerIp(String ownerIp) { this.ownerIp = ownerIp; }

    public Token getParentToken() { return parentToken; }
    public void setParentToken(Token parentToken) { this.parentToken = parentToken; }

    public List<Token> getChildren() { return children; }

    public LocalDateTime getCreatedAt() { return createdAt; }

    public TokenStatus getStatus() { return status; }
    public void setStatus(TokenStatus status) { this.status = status; }

    public LocalDateTime getRevokedAt() { return revokedAt; }
    public void setRevokedAt(LocalDateTime revokedAt) { this.revokedAt = revokedAt; }

    public String getRevokedReason() { return revokedReason; }
    public void setRevokedReason(String revokedReason) { this.revokedReason = revokedReason; }
}

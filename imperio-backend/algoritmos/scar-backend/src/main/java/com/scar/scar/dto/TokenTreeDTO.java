package com.scar.scar.dto;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public class TokenTreeDTO {

    private String value;
    private LocalDateTime createdAt;
    private int depth;
    private List<TokenTreeDTO> children = new ArrayList<>();

    public TokenTreeDTO(String value, LocalDateTime createdAt, int depth) {
        this.value = value;
        this.createdAt = createdAt;
        this.depth = depth;
    }

    public void addChild(TokenTreeDTO child) {
        this.children.add(child);
    }

    public String getValue() {
        return value;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public int getDepth() {
        return depth;
    }

    public List<TokenTreeDTO> getChildren() {
        return children;
    }
}

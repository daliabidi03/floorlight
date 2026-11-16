package tn.esprit.floorlight.identity;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import tn.esprit.floorlight.support.IntegrationTest;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Les tests des services Python vérifient chaque route × chaque rôle avec les permissions de
 * {@code libs/auth/.../role_permissions.json} (EXT-130) : ce fichier doit dire exactement ce que la
 * base donne à chaque rôle, migrations comprises. Une migration qui change un rôle fait échouer ce
 * test tant que le fichier n'est pas mis à jour.
 */
@IntegrationTest
class RolePermissionsFileIntegrationTest {

    private static final Path FILE = Path.of("../../libs/auth/src/floorlight_auth/role_permissions.json");

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private JsonMapper jsonMapper;

    @Test
    void thePythonServicesKnowExactlyThePermissionsOfEachRole() throws IOException {
        JsonNode roles = jsonMapper.readTree(Files.readString(FILE)).get("roles");
        Map<String, Set<String>> fromFile = new TreeMap<>();
        for (Map.Entry<String, JsonNode> role : roles.properties()) {
            Set<String> permissions = new TreeSet<>();
            role.getValue().forEach(permission -> permissions.add(permission.asString()));
            fromFile.put(role.getKey(), permissions);
        }
        Map<String, Set<String>> fromDatabase = new TreeMap<>();
        jdbc.query("SELECT role_code, permission_code FROM core.role_permissions", row -> {
            fromDatabase
                    .computeIfAbsent(row.getString("role_code"), role -> new TreeSet<>())
                    .add(row.getString("permission_code"));
        });

        assertThat(fromFile).isEqualTo(fromDatabase);
    }
}

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { type APIRequestContext, expect, test } from "@playwright/test";

import { isAgainstRunningStack } from "./session";

/**
 * Reconstruction du gateway sans 502 (ADR-005 §3, nginx.conf.template) : le conteneur web relaie
 * /api et /ws vers le gateway par son nom. Reconstruit, le gateway reçoit une nouvelle adresse ;
 * Nginx doit la retrouver lui-même, sans être redémarré.
 *
 * Le test reconstruit vraiment le gateway : il interrompt la plateforme pendant une trentaine de
 * secondes. Il ne tourne donc pas avec les autres parcours, mais seul : `task test:e2e:gateway`.
 */
const isGatewayRebuildEnabled = process.env.E2E_GATEWAY_REBUILD === "1";
const REPOSITORY_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const HEALTH = "/api/v1/health";
/** Durée pendant laquelle Nginx garde une adresse résolue (`resolver … valid=`), plus une marge. */
const RESOLUTION_DELAY_MS = 10_000 + 10_000;
/** Requêtes consécutives qui doivent toutes passer, une fois l'adresse relue. */
const STEADY_REQUESTS = 20;
/** Conteneurs qui occupent des adresses du réseau le temps du test (voir `rebuildGatewayElsewhere`). */
const ADDRESS_HOLDER_PREFIX = "floorlight-test-address-holder";
/** Bien plus que les trous laissés par les conteneurs de la plateforme sous l'ancienne adresse. */
const MAX_ADDRESS_HOLDERS = 30;

function docker(...args: string[]): string {
  return execFileSync("docker", args, { cwd: REPOSITORY_ROOT, encoding: "utf8" }).trim();
}

function gatewayContainer(): string {
  return docker("compose", "ps", "--quiet", "gateway");
}

/** L'adresse d'un conteneur sur un réseau. */
function containerAddress(container: string, network: string): string {
  return docker(
    "inspect",
    "--format",
    `{{(index .NetworkSettings.Networks "${network}").IPAddress}}`,
    container,
  );
}

/** Le réseau du gateway (le premier, il n'en a qu'un) et son adresse sur ce réseau. */
function gatewayAddress(): { network: string; address: string } {
  const container = gatewayContainer();
  const network = docker(
    "inspect",
    "--format",
    "{{range $name, $settings := .NetworkSettings.Networks}}{{$name}}{{end}}",
    container,
  );
  return { network, address: containerAddress(container, network) };
}

/** Adresse IPv4 en nombre, pour comparer deux adresses du même réseau. */
function addressValue(address: string): number {
  return address.split(".").reduce((value, part) => value * 256 + Number(part), 0);
}

/**
 * Occupe les adresses libres jusqu'à l'ancienne adresse du gateway comprise. Docker donne à chaque
 * conteneur la plus petite adresse libre (constaté sous Docker Desktop) ou la suivante de la
 * dernière donnée : dans les deux cas, on s'arrête au premier conteneur placé à l'ancienne adresse
 * ou au-delà. Le gateway recréé ensuite ne peut plus la reprendre.
 */
function holdAddressesUpTo(network: string, address: string, image: string): void {
  for (let index = 0; index < MAX_ADDRESS_HOLDERS; index += 1) {
    const holder = `${ADDRESS_HOLDER_PREFIX}-${index}`;
    docker(
      "run",
      "--detach",
      "--rm",
      "--name",
      holder,
      "--network",
      network,
      "--entrypoint",
      "sleep",
      image,
      "300",
    );
    if (addressValue(containerAddress(holder, network)) >= addressValue(address)) {
      return;
    }
  }
  throw new Error(`Plus de ${MAX_ADDRESS_HOLDERS} adresses libres avant ${address}.`);
}

function removeAddressHolders(): void {
  const holders = docker("ps", "--all", "--quiet", "--filter", `name=${ADDRESS_HOLDER_PREFIX}`);
  if (holders !== "") {
    docker("rm", "--force", ...holders.split("\n"));
  }
}

/**
 * Reconstruit l'image du gateway et recrée son conteneur, avec la certitude qu'il change
 * d'adresse, comme lorsque d'autres conteneurs ont été recréés entre-temps.
 */
function rebuildGatewayElsewhere({ network, address }: { network: string; address: string }): void {
  docker("compose", "build", "gateway");
  const image = docker("inspect", "--format", "{{.Config.Image}}", gatewayContainer());
  docker("compose", "rm", "--stop", "--force", "gateway");
  holdAddressesUpTo(network, address, image);
  docker("compose", "up", "--detach", "--no-deps", "--wait", "gateway");
}

async function healthStatus(request: APIRequestContext): Promise<number> {
  const response = await request.get(HEALTH, { timeout: 5_000, failOnStatusCode: false });
  return response.status();
}

test.describe("reconstruction du gateway sur la plateforme démarrée", () => {
  test.skip(
    !isAgainstRunningStack || !isGatewayRebuildEnabled,
    "Interrompt la plateforme : lancé seul, par « task test:e2e:gateway ».",
  );

  test("le conteneur web retrouve le gateway reconstruit, sans 502 ni redémarrage", async ({
    request,
  }) => {
    test.setTimeout(300_000);
    expect(await healthStatus(request)).toBe(200);
    const before = gatewayAddress();

    try {
      rebuildGatewayElsewhere(before);
      const after = gatewayAddress();
      expect(after.address, "le gateway reconstruit doit changer d'adresse").not.toBe(
        before.address,
      );

      // Nginx relit l'adresse du gateway au plus tard à l'expiration de la précédente
      await expect
        .poll(() => healthStatus(request), { timeout: RESOLUTION_DELAY_MS, intervals: [500] })
        .toBe(200);
      const statuses: number[] = [];
      for (let index = 0; index < STEADY_REQUESTS; index += 1) {
        statuses.push(await healthStatus(request));
      }
      expect(statuses.filter((status) => status !== 200)).toEqual([]);
    } finally {
      removeAddressHolders();
    }
  });
});

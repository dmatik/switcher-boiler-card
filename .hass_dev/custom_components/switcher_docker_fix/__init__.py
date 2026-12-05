"""Dev-only workaround for aioswitcher >= 6.5 behind Docker Desktop NAT on Windows.

aioswitcher >= 6.5 uses the UDP socket peer address (addr[0]) instead of the IP
embedded in the Switcher broadcast payload. Behind Docker Desktop NAT/host-proxy
on Windows, addr[0] is rewritten to the Docker gateway (e.g. 172.17.0.1 or
192.168.65.x), causing outgoing TCP commands to fail.

This dev-only component patches UdpClientProtocol.datagram_received so that when
addr[0] is a Docker/NAT address, the device's real LAN IP is extracted from the
broadcast payload.
"""

from __future__ import annotations

from binascii import hexlify
import ipaddress
import logging
import socket
import struct
from typing import Any

from aioswitcher.bridge import DatagramParser, UdpClientProtocol
from homeassistant.core import HomeAssistant
from homeassistant.helpers.typing import ConfigType

_LOGGER = logging.getLogger(__name__)
_NAT_PREFIXES = ("172.17.", "192.168.65.", "127.")
_PATCHED = False
_LOGGED_REWRITES: set[tuple[str, str]] = set()


def _extract_payload_ip(data: bytes) -> str | None:
    """Extract the device IPv4 address from a Switcher UDP broadcast payload."""
    parser = DatagramParser(data)
    if not parser.is_switcher_originator():
        return None

    # Type 1 (water heater, power plug, heater): bytes 76..80 (hex 152..160)
    # Type 2 (breeze, runners, lights): bytes 77..81 (hex 154..162)
    if len(data) in (165, 171):
        hex_start, hex_end = 152, 160
    else:
        hex_start, hex_end = 154, 162

    hex_ip = hexlify(data)[hex_start:hex_end]
    if len(hex_ip) != 8:
        return None

    # Standard aioswitcher little-endian format
    le_ip = socket.inet_ntoa(struct.pack("<L", int(hex_ip, 16)))
    if ipaddress.IPv4Address(le_ip).is_private and not le_ip.startswith("0."):
        return le_ip

    # Fallback big-endian
    be_ip = socket.inet_ntoa(data[hex_start // 2 : hex_end // 2])
    if ipaddress.IPv4Address(be_ip).is_private and not be_ip.startswith("0."):
        return be_ip

    return None


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Patch aioswitcher UDP datagram_received for Docker Desktop NAT."""
    global _PATCHED
    if _PATCHED:
        return True

    orig_datagram_received = UdpClientProtocol.datagram_received

    def _patched_datagram_received(
        self: UdpClientProtocol, data: bytes, addr: tuple[Any, Any]
    ) -> None:
        src_ip = addr[0]
        if isinstance(src_ip, str) and src_ip.startswith(_NAT_PREFIXES):
            try:
                real_ip = _extract_payload_ip(data)
                if real_ip and real_ip != src_ip:
                    key = (src_ip, real_ip)
                    if key not in _LOGGED_REWRITES:
                        _LOGGED_REWRITES.add(key)
                        _LOGGER.warning(
                            "switcher_docker_fix: rewriting NAT source IP %s -> %s",
                            src_ip,
                            real_ip,
                        )
                    addr = (real_ip, addr[1])
            except Exception:  # noqa: BLE001
                _LOGGER.debug("switcher_docker_fix: failed to extract payload IP", exc_info=True)
        return orig_datagram_received(self, data, addr)

    UdpClientProtocol.datagram_received = _patched_datagram_received  # type: ignore[method-assign]
    _PATCHED = True
    _LOGGER.warning("switcher_docker_fix: patched aioswitcher UdpClientProtocol.datagram_received")
    return True

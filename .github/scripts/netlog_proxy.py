"""Minimal logging HTTP/CONNECT proxy for the emulator (-http-proxy). Logs every destination host."""
import asyncio, sys, time

LOG = open(sys.argv[1] if len(sys.argv) > 1 else "proxy.log", "a", buffering=1)


async def pipe(r, w):
    try:
        while data := await r.read(65536):
            w.write(data)
            await w.drain()
    except Exception:
        pass
    finally:
        try:
            w.close()
        except Exception:
            pass


async def handle(cr, cw):
    try:
        head = await cr.readuntil(b"\r\n\r\n")
    except Exception:
        cw.close()
        return
    line = head.split(b"\r\n", 1)[0].decode(errors="replace")
    method, target, _ = (line.split(" ") + ["", ""])[:3]
    if method == "CONNECT":
        host, _, port = target.rpartition(":")
        LOG.write(f"{time.strftime('%H:%M:%S')} CONNECT {host}:{port}\n")
        try:
            ur, uw = await asyncio.open_connection(host, int(port))
        except Exception as e:
            LOG.write(f"  fail {e}\n")
            cw.close()
            return
        cw.write(b"HTTP/1.1 200 Connection established\r\n\r\n")
        await cw.drain()
    else:
        hostline = [h for h in head.split(b"\r\n") if h.lower().startswith(b"host:")]
        hp = hostline[0].split(b":", 1)[1].strip().decode() if hostline else ""
        host, _, port = hp.partition(":")
        LOG.write(f"{time.strftime('%H:%M:%S')} {method} http://{hp}{target if target.startswith('/') else ''}\n")
        try:
            ur, uw = await asyncio.open_connection(host, int(port or 80))
        except Exception as e:
            LOG.write(f"  fail {e}\n")
            cw.close()
            return
        uw.write(head)
    await asyncio.gather(pipe(cr, uw), pipe(ur, cw))


async def main():
    srv = await asyncio.start_server(handle, "127.0.0.1", 8888)
    async with srv:
        await srv.serve_forever()


asyncio.run(main())

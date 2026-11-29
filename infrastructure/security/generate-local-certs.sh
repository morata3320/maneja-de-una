#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
root=local-certs
if [ -e "$root" ]; then
  echo "local-certs already exists. Use a separate clean checkout or explicitly remove expired LOCAL fixtures." >&2
  exit 1
fi
mkdir -p "$root"/{kong,availability,esb,rabbitmq}
openssl req -x509 -newkey rsa:3072 -nodes -sha256 -days 7 -subj '/CN=Maneja disposable local CA' -keyout "$root/ca.key" -out "$root/ca.crt" -addext 'basicConstraints=critical,CA:TRUE' -addext 'keyUsage=critical,keyCertSign,cRLSign'
issue() {
  local dir="$1" name="$2" cn="$3" san="$4" usage="$5"
  openssl req -newkey rsa:2048 -nodes -subj "/CN=$cn" -keyout "$root/$dir/$name.key" -out "$root/$dir/$name.csr"
  printf 'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=%s\nsubjectAltName=%s\n' "$usage" "$san" > "$root/$dir/ext.cnf"
  openssl x509 -req -in "$root/$dir/$name.csr" -CA "$root/ca.crt" -CAkey "$root/ca.key" -CAcreateserial -days 7 -sha256 -extfile "$root/$dir/ext.cnf" -out "$root/$dir/$name.crt"
  cp "$root/ca.crt" "$root/$dir/ca.crt"
  rm "$root/$dir/$name.csr" "$root/$dir/ext.cnf"
  # Local disposable fixtures mounted to unprivileged containers. Never use as production keys.
  chmod 755 "$root/$dir"
  chmod 644 "$root/$dir/"*.crt "$root/$dir/$name.key"
}
issue kong server localhost 'DNS:localhost,IP:127.0.0.1' serverAuth
issue availability server availability-service 'DNS:availability-service' serverAuth
issue esb client integration-esb 'DNS:integration-esb' clientAuth
issue rabbitmq server rabbitmq 'DNS:rabbitmq' serverAuth
chmod 755 "$root"
chmod 644 "$root/ca.crt"
echo "Disposable local certificates generated. Keep local-certs out of Git."

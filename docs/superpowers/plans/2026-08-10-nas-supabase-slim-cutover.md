# NAS Supabase 슬림화 + 컷오버 완료 — 구현 플랜

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development(권장) 또는 superpowers:executing-plans 로 Task 단위 실행. 체크박스(`- [ ]`)로 추적한다.
>
> **이 플랜은 인프라 작업이다.** 코드 TDD가 아니라 **검증 명령의 출력이 테스트 역할**을 한다. 각 Task는 "실행 → 검증 명령 → 기대 출력" 사이클로 구성된다. NAS SSH·DSM UI·DNS·텔레그램 콘솔에서 사람이 해야 하는 단계는 `[사용자 실행]`으로 표시한다.

**Goal:** 가동 중인 self-host Supabase 스택을 11개 → 4개 컨테이너로 줄이고, 백업·알림·런북을 갖춘 뒤, 2026-06-08에 멈춘 DNS 컷오버를 완주해 클라우드/NAS 이중 관리를 종료한다.

**Architecture:** `/volume1/docker/jsm`(compose 프로젝트명 `supabase`)에서 미사용 서비스 7종을 compose `profiles`로 비활성화하고 `kong → studio` 의존만 제거한다. 운영 스크립트는 저장소(`ops/nas/`)에서 버전 관리하고 NAS로 복사해 DSM 작업 스케줄러로 돌린다. 스키마는 이미 양쪽이 일치하므로(실측 확인) 컷오버 시 데이터만 동기하고, 미적용 마이그레이션 7종은 NAS에만 적용한다.

**Tech Stack:** Docker Compose · Supabase self-host(PostgreSQL 17.6.1 · GoTrue · PostgREST · Kong 3.9.1) · Synology DSM(역방향 프록시 · Let's Encrypt · 작업 스케줄러) · Cloudflare DNS · Gitea Registry · Next.js 16(standalone)

**근거 Spec:** `docs/superpowers/specs/2026-08-10-nas-supabase-slim-cutover-design.md`

---

## Global Constraints

이 섹션의 제약은 **모든 Task에 암묵적으로 포함**된다.

**접속·실행 환경**

- NAS SSH: `ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me` (22번 포트 아님)
- NAS에서 docker는 PATH에 없다. 매 세션 `export PATH=/usr/local/bin:$PATH` 선행 필수
- compose 실행 디렉토리: `/volume1/docker/jsm` — **compose 프로젝트명은 `supabase`**(`docker-compose.yml` 11행 `name: supabase`)
- `.env` 11행에 `COMPOSE_FILE=docker-compose.yml:docker-compose.pg17.yml`이 이미 설정되어 있다. 따라서 `/volume1/docker/jsm`에서는 `docker compose`만 쳐도 PG17 오버라이드가 적용된다. **다른 디렉토리에서 실행하면 PG15로 기동을 시도하다 실패한다.**

**무손상 규칙 (Spec §6 G1~G8)**

- 모든 compose 명령은 `cd /volume1/docker/jsm` 후 실행. 경로 없는 전역 `docker` 명령 금지
- 금지 명령: `sh reset.sh` · `docker system|volume|network|image prune` · `docker stop $(docker ps -q)` · `docker rm -f $(docker ps -aq)` · `rm -rf /volume1/docker/jsm/volumes/db/data`
- **`/volume1/docker/supabase`에서 compose 명령 금지.** 그곳은 Supabase 공식 저장소 클론이고 실행 스택이 아니다. 실행 스택은 `/volume1/docker/jsm`이다. 이름이 직관과 반대라 최대 오조작 위험
- 삭제·정지는 서비스 이름을 명시해서만. 와일드카드 금지
- 그룹 B(`webpage` 17개) · 그룹 C(gitea·mariadb·portainer·file-server·slaymaple·obsidian-livesync·palworld-server·saju-engine) 컨테이너·볼륨·네트워크는 **일절 건드리지 않는다**
- 호스트 포트를 새로 열지 않는다

**DB landmine**

- 🔴 **`supabase/migrations/2026-07-02-phase0-cleanup.sql`을 클라우드 Supabase에 적용하지 마라.** `DROP TABLE IF EXISTS ebay_search_history;`가 들어 있고, 이 테이블은 클라우드를 공유하는 **별개 앱(ebay)의 데이터**다. 파일 헤더의 "적용 대상: 클라우드 + NAS 양쪽" 주석은 잘못됐다. **이 플랜의 모든 마이그레이션은 NAS에만 적용한다.**
- 클라우드 Supabase는 ebay·lotto·wk와 공유한다. 클라우드에서 삭제성 작업 금지

**꺾쇠 표기에 대하여**

`<클라우드 비밀번호>` `<클라우드호스트>` `<Step 1의 값>` 같은 표기는 **미정 placeholder가 아니라 환경 고유 시크릿**이다. 각각 어느 단계에서 확보하는지 명시되어 있으니, 실행 시 실제 값으로 치환한다. 키·비밀번호는 명령줄이나 저장소에 남기지 않는다.

**실측 기준값 (2026-08-10)**

| 항목 | 값 |
|---|---|
| 클라우드 행 수 | profiles 4 · contact_requests 1 · quotes 4 · project_milestones 7 · orders 15 · payments 4 · products 28 · pack_files 0 · saju_records 3 · survey_responses 0 |
| NAS 행 수 | 위와 동일. **단 contact_requests 0** (유일한 차이) · auth.users 4 |
| 스키마 | 양쪽 동일 — client-portal·products-extend의 ALTER 컬럼 모두 존재 확인 |
| 양쪽 모두 없는 테이블 | `service_settings` · `ad_channels` · `tarot_readings` · `ai_usage_log` · `music_tracks` |

---

## File Structure

**저장소 (버전 관리)**

| 파일 | 책임 |
|---|---|
| `ops/nas/backup.sh` (신규) | pg_dump 일일 백업 + 무결성 확인 + 14세대 로테이션 |
| `ops/nas/healthcheck.sh` (신규) | auth·rest·app 200 확인, 실패 시 텔레그램 |
| `ops/nas/notify.env.example` (신규) | 헬스체크가 읽는 환경변수 템플릿 (실제 값은 NAS에만) |
| `supabase/migrations/2026-08-10-service-settings.sql` (신규) | `service_settings` 테이블 DDL — 지금까지 마이그레이션 파일이 없고 `app/admin/services/page.tsx`의 코드 스니펫으로만 존재했다 |
| `docs/RUNBOOK-nas-supabase.md` (신규) | 기동·정지·백업·복원·마이그레이션·장애 대응 단일 문서 |
| `CLAUDE.md` (수정) | 컷오버 후 "클라우드 + NAS 양쪽 적용 필수" 규약 삭제 |

**NAS (버전 관리 밖)**

| 경로 | 책임 |
|---|---|
| `/volume1/docker/jsm/docker-compose.yml` | 슬림화 대상 — `profiles` 게이팅 + `kong.depends_on` 제거 |
| `/volume1/docker/jsm/ops/` | 저장소 `ops/nas/` 사본 + `notify.env`(시크릿) |
| `/volume1/backup/jsm/` | pg_dump 보관소 (그룹 B·C 경로와 분리) |

---

# Phase 1 — 슬림화

> 현재 NAS 스택은 운영 트래픽 0이다. 트래픽을 받기 전에 개조를 끝낸다. 실패해도 서비스 영향 없음.

### Task 1: 사전 스냅샷과 백업

**Files:**
- Create (NAS): `/volume1/backup/jsm/pre-slim/` 하위 스냅샷 4종

**Interfaces:**
- Produces: `/volume1/backup/jsm/pre-slim/ps-before.txt` · `vol-before.txt` · `net-before.txt` · `jsm-pre-slim.dump` — Task 3의 무손상 검증과 Task 5의 복원 리허설이 이 파일들을 사용한다

- [ ] **Step 1: 스냅샷 3종 저장**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
mkdir -p /volume1/backup/jsm/pre-slim
cd /volume1/backup/jsm/pre-slim
docker ps -a --format "{{.Label \"com.docker.compose.project\"}}|{{.Names}}|{{.State}}|{{.Ports}}" | sort > ps-before.txt
docker volume ls --format "{{.Label \"com.docker.compose.project\"}}|{{.Name}}" | sort > vol-before.txt
docker network ls --format "{{.Name}}|{{.Driver}}" | sort > net-before.txt
wc -l ps-before.txt vol-before.txt net-before.txt'
```

기대: `ps-before.txt` 41행 내외(전체 컨테이너), 세 파일 모두 0행이 아님

- [ ] **Step 2: compose 원본 보존**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
cd /volume1/docker/jsm
cp -n docker-compose.yml /volume1/backup/jsm/pre-slim/docker-compose.yml.orig
ls -la /volume1/backup/jsm/pre-slim/docker-compose.yml.orig'
```

기대: 20737 바이트 내외 파일 존재. (`docker-compose.yml.bak`·`.oauth.bak`도 이미 같은 디렉토리에 있으니 함께 롤백 자산으로 남긴다)

- [ ] **Step 3: DB 백업**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
docker exec supabase-db pg_dump -U postgres -d postgres -Fc > /volume1/backup/jsm/pre-slim/jsm-pre-slim.dump
ls -lh /volume1/backup/jsm/pre-slim/jsm-pre-slim.dump'
```

기대: 수 MB 파일 (PG 데이터 실측 67.7 MB, 압축 덤프는 그보다 작음)

- [ ] **Step 4: 덤프 무결성 확인**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
docker exec -i supabase-db pg_restore -l < /volume1/backup/jsm/pre-slim/jsm-pre-slim.dump | wc -l'
```

기대: 수백 행의 목록 출력. 0행이거나 에러면 덤프가 깨진 것이니 **여기서 중단**하고 원인부터 해결한다.

---

### Task 2: compose 슬림화

**Files:**
- Modify (NAS): `/volume1/docker/jsm/docker-compose.yml`

**Interfaces:**
- Consumes: Task 1의 `docker-compose.yml.orig`(롤백용)
- Produces: `docker compose up -d` 시 `db`·`kong`·`auth`·`rest` 4종만 기동하는 compose. studio·meta는 `--profile studio`로 온디맨드 기동 가능

**배경:** 서비스 블록을 지우지 않고 compose `profiles`로 게이팅한다. 프로파일이 붙은 서비스는 기본 `up`에서 제외된다. YAML 구조를 건드리지 않아 파손 위험이 없고, 되돌리기도 한 줄 삭제로 끝난다. 상류 정의도 보존된다.

- [ ] **Step 1: `kong`의 `depends_on: studio` 제거**

`docker-compose.yml` 81~83행. **이 단계를 빠뜨리면 슬림화 후 kong이 기동하지 않는다** — compose는 활성 서비스가 프로파일로 비활성화된 서비스에 의존하는 것을 오류로 처리한다.

```yaml
# 삭제 대상 (kong 서비스 블록 내부)
    depends_on:
      studio:
        condition: service_healthy
```

- [ ] **Step 2: 미사용 5종에 `profiles` 부여**

각 서비스 블록의 `container_name:` 바로 아래에 한 줄씩 추가한다.

```yaml
  realtime:
    container_name: realtime-dev.supabase-realtime
    profiles: ["unused"]

  storage:
    container_name: supabase-storage
    profiles: ["unused"]

  imgproxy:
    container_name: supabase-imgproxy
    profiles: ["unused"]

  functions:
    container_name: supabase-edge-functions
    profiles: ["unused"]

  supavisor:
    container_name: supabase-pooler
    profiles: ["unused"]
```

- [ ] **Step 3: studio·meta에 `studio` 프로파일 부여**

studio는 SQL 콘솔이 필요할 때만 띄운다. studio는 pg-meta를 통해 DB와 통신하므로 meta도 같은 프로파일로 묶는다.

```yaml
  studio:
    container_name: supabase-studio
    profiles: ["studio"]

  meta:
    container_name: supabase-meta
    profiles: ["studio"]
```

- [ ] **Step 4: compose 문법 검증 (기동 전)**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
cd /volume1/docker/jsm
docker compose config --services'
```

기대 출력 — 정확히 4행:
```
kong
auth
rest
db
```

프로파일이 붙은 7종이 목록에 나오면 Step 2~3이 반영되지 않은 것이다. 에러가 나면 YAML 들여쓰기 문제이니 `docker-compose.yml.orig`로 되돌리고 다시 시작한다.

- [ ] **Step 5: 이미지 태그 고정 확인**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
cd /volume1/docker/jsm
docker compose config | grep -E "^\s+image:"'
```

기대: 4개 모두 구체 태그. `latest`가 하나라도 보이면 현재 실행 중인 digest로 고정한 뒤 진행한다. (실측 기준 db=`supabase/postgres:17.6.1.084`, kong=`kong/kong:3.9.1`은 이미 고정됨)

---

### Task 3: 슬림 스택 기동과 무손상 검증

**Files:**
- 없음 (NAS 런타임 조작)

**Interfaces:**
- Consumes: Task 1의 `ps-before.txt`·`vol-before.txt`·`net-before.txt`, Task 2의 슬림화된 compose
- Produces: 4개 컨테이너로 가동 중인 Supabase 스택

- [ ] **Step 1: 미사용 7종 정지·제거**

이름을 명시해서만 제거한다.

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
cd /volume1/docker/jsm
docker compose rm -s -f studio meta realtime storage imgproxy functions supavisor'
```

기대: 7개 컨테이너 Stopping/Removing 메시지

- [ ] **Step 2: 남은 4종 재기동**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
cd /volume1/docker/jsm
docker compose up -d'
```

- [ ] **Step 3: 4개만 살아 있는지 확인**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
docker ps --filter label=com.docker.compose.project=supabase --format "{{.Names}}|{{.Status}}"'
```

기대: 정확히 4행 — `supabase-db`·`supabase-kong`·`supabase-auth`·`supabase-rest`, 전부 Up. kong은 `(healthy)`여야 한다.

kong이 안 떴다면 Task 2 Step 1(`depends_on: studio` 제거)을 확인한다.

- [ ] **Step 3b: 6543 공개 바인딩 해소 확인**

슬림화 전 `supabase-pooler`가 Postgres 프로토콜 포트 6543을 `0.0.0.0`으로 열어두고 있었다. pooler 제거로 닫혀야 한다.

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
docker ps --format "{{.Names}}|{{.Ports}}" | grep -E "6543" || echo "6543 노출 없음 (정상)"'
```

기대: `6543 노출 없음 (정상)`

- [ ] **Step 4: 기능 검증 — 내부**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
ANON=$(grep -m1 "^ANON_KEY=" /volume1/docker/jsm/.env | cut -d= -f2-)
echo -n "auth  : "; curl -s -o /dev/null -w "%{http_code}\n" -m 10 http://localhost:8100/auth/v1/health
echo -n "rest  : "; curl -s -o /dev/null -w "%{http_code}\n" -m 10 -H "apikey: $ANON" http://localhost:8100/rest/v1/
echo -n "query : "; curl -s -m 10 -H "apikey: $ANON" "http://localhost:8100/rest/v1/products?select=id&limit=1" | head -c 80; echo'
```

기대: auth `200` · rest `200` · query가 JSON 배열(`[{"id":...}]`) 반환

- [ ] **Step 5: 기능 검증 — 외부 도메인**

```bash
curl -s -o /dev/null -w "supa health = %{http_code}\n" -m 15 https://supa.jaengseung-made.com/auth/v1/health
```

기대: `200`

- [ ] **Step 6: 🔴 무손상 검증 — 그룹 B·C 변화 0**

이 플랜에서 "gahusb 자산 무손상"의 **유일한 객관적 증거**다.

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
cd /volume1/backup/jsm/pre-slim
docker ps -a --format "{{.Label \"com.docker.compose.project\"}}|{{.Names}}|{{.State}}|{{.Ports}}" | sort > ps-after.txt
docker volume ls --format "{{.Label \"com.docker.compose.project\"}}|{{.Name}}" | sort > vol-after.txt
docker network ls --format "{{.Name}}|{{.Driver}}" | sort > net-after.txt
echo "=== 컨테이너 diff ==="; diff ps-before.txt ps-after.txt || true
echo "=== 볼륨 diff ==="; diff vol-before.txt vol-after.txt || true
echo "=== 네트워크 diff ==="; diff net-before.txt net-after.txt || true'
```

기대: 컨테이너 diff에 `supabase|` 로 시작하는 **7행 삭제만** 나타난다. 볼륨·네트워크 diff는 **완전히 비어 있어야 한다**.

`webpage|` · `gitea` · `mariadb` · `portainer` · `file-server` · `slaymaple` · `10|` · `palworld` · `saju-engine` 이 diff에 한 줄이라도 등장하면 **즉시 중단**하고 원인을 규명한다.

- [ ] **Step 7: 그룹 B·C 스모크 테스트**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
for p in 8080 18000 18250 18300 18500 18600 18700 18800 18850 18900 18920 18950 19000 3000 9000; do
  printf "%-6s %s\n" "$p" "$(curl -s -o /dev/null -m 8 -w "%{http_code}" http://localhost:$p/ || echo TIMEOUT)"
done'
```

기대: 슬림화 이전과 동일한 응답 코드. (200/404/301 등 서비스마다 다르지만 **TIMEOUT이나 000이 새로 생기면 안 된다**)

- [ ] **Step 8: 메모리 회수 확인**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
docker stats --no-stream --format "{{.Name}}|{{.MemUsage}}" | grep -E "supabase|jsm-web"
free -h | head -2'
```

기대: Supabase 4종 합계 약 350 MiB (슬림화 전 1,204 MiB). 회수량 약 855 MiB.

- [ ] **Step 9: studio 온디맨드 기동 확인 후 즉시 정지**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
cd /volume1/docker/jsm
docker compose --profile studio up -d studio meta
sleep 20
docker ps --filter name=supabase-studio --format "{{.Names}}|{{.Status}}"
docker compose --profile studio rm -s -f studio meta
docker ps --filter label=com.docker.compose.project=supabase --format "{{.Names}}" | wc -l'
```

기대: studio가 Up 상태로 뜬 뒤 제거되고, 마지막 줄이 `4`

- [ ] **Step 10: 커밋 (저장소 측 변경 없음 — 기록만)**

이 Task는 NAS 런타임만 바꾼다. 저장소 커밋은 Task 7(런북)에서 함께 한다. 여기서는 Step 6의 diff 출력을 `/volume1/backup/jsm/pre-slim/verify.txt`로 남긴다.

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
cd /volume1/backup/jsm/pre-slim
{ echo "=== slim 완료 $(date) ==="; diff ps-before.txt ps-after.txt; } > verify.txt 2>&1 || true
cat verify.txt'
```

---

# Phase 2 — 운영 체계

### Task 4: 백업 스크립트와 스케줄

**Files:**
- Create: `ops/nas/backup.sh`
- Deploy to (NAS): `/volume1/docker/jsm/ops/backup.sh`

**Interfaces:**
- Produces: `/volume1/backup/jsm/jsm-YYYYmmdd-HHMM.dump` 14세대. Task 5의 복원 리허설이 최신 파일을 소비한다

- [ ] **Step 1: 백업 스크립트 작성**

`ops/nas/backup.sh`:

```sh
#!/bin/sh
# NAS self-host Supabase 일일 백업. DSM 작업 스케줄러에서 호출한다.
# 무결성 확인까지 통과한 덤프만 남긴다.
set -eu

DOCKER=/usr/local/bin/docker
DEST=/volume1/backup/jsm
KEEP=14
STAMP=$(date +%Y%m%d-%H%M)
OUT="$DEST/jsm-$STAMP.dump"

mkdir -p "$DEST"

$DOCKER exec supabase-db pg_dump -U postgres -d postgres -Fc > "$OUT"

# 목록을 읽을 수 없으면 깨진 덤프다. 지우고 실패로 끝낸다.
if ! $DOCKER exec -i supabase-db pg_restore -l < "$OUT" > /dev/null 2>&1; then
  rm -f "$OUT"
  echo "backup FAILED: pg_restore -l 검증 실패" >&2
  exit 1
fi

# 최신 KEEP개만 남기고 삭제
ls -1t "$DEST"/jsm-*.dump 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r old; do
  rm -f "$old"
done

echo "backup OK: $OUT ($(wc -c < "$OUT") bytes)"
```

- [ ] **Step 2: NAS로 배포하고 수동 1회 실행**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me 'mkdir -p /volume1/docker/jsm/ops'
scp -P 2300 -i ~/.ssh/id_rsa ops/nas/backup.sh bgg8988@gahusb.synology.me:/volume1/docker/jsm/ops/backup.sh
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
chmod +x /volume1/docker/jsm/ops/backup.sh
sh /volume1/docker/jsm/ops/backup.sh'
```

기대: `backup OK: /volume1/backup/jsm/jsm-<stamp>.dump (<수 MB> bytes)`

- [ ] **Step 3: 로테이션 로직 검증 (격리된 임시 디렉토리)**

실제 백업 디렉토리에서 시험하면 진짜 덤프가 지워질 수 있다. 임시 디렉토리에서 로테이션 로직만 확인한다.

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
T=$(mktemp -d); cd "$T"
for i in $(seq 1 20); do : > "jsm-$i.dump"; done
ls -1t jsm-*.dump | tail -n +15 | while read -r f; do rm -f "$f"; done
echo "남은 파일 수: $(ls -1 jsm-*.dump | wc -l)"
rm -rf "$T"'
```

기대: `남은 파일 수: 14`

- [ ] **Step 4: 오프사이트 사본 명령 확인**

NAS는 볼륨이 `/volume1` 하나뿐이라(실측 `/dev/vg1/volume_1`) NAS 내부 복사는 진짜 이중화가 아니다. **주 1회 로컬 작업 PC로 내려받는다.**

```bash
mkdir -p ~/backup/jsm
scp -P 2300 -i ~/.ssh/id_rsa \
  "bgg8988@gahusb.synology.me:$(ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me 'ls -1t /volume1/backup/jsm/jsm-*.dump | head -1')" \
  ~/backup/jsm/
ls -lh ~/backup/jsm/ | tail -3
```

기대: 최신 덤프가 로컬에 내려받아짐. 이 명령은 Task 7 런북의 백업 섹션에 그대로 싣는다.

- [ ] **Step 5: `[사용자 실행]` DSM 작업 스케줄러 등록**

DSM → 제어판 → 작업 스케줄러 → 생성 → 예약된 작업 → 사용자 정의 스크립트

- 작업 이름: `jsm-supabase-backup`
- 사용자: `bgg8988`
- 일정: 매일 **04:10** (NAS 병목이 디스크 IO이므로 한산한 새벽으로 잡는다)
- 명령: `sh /volume1/docker/jsm/ops/backup.sh`

등록 후 "실행" 버튼으로 1회 수동 실행하고 결과가 정상인지 확인한다.

- [ ] **Step 6: 커밋**

```bash
git add ops/nas/backup.sh
git commit -m "feat(ops): NAS Supabase 일일 백업 스크립트 (무결성 검증 + 14세대 로테이션)"
```

---

### Task 5: 복원 리허설

**Files:**
- 없음 (검증 절차. 결과는 Task 7 런북에 기록)

**Interfaces:**
- Consumes: Task 4가 만든 최신 `.dump`

**배경:** 복원해본 적 없는 백업은 백업이 아니다. 운영 DB를 건드리지 않도록 임시 데이터베이스에 복원해 행 수를 대조한다.

- [ ] **Step 1: 임시 DB에 복원**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
LATEST=$(ls -1t /volume1/backup/jsm/jsm-*.dump | head -1)
echo "복원 대상: $LATEST"
docker exec -i supabase-db psql -U postgres -c "DROP DATABASE IF EXISTS restore_test;"
docker exec -i supabase-db psql -U postgres -c "CREATE DATABASE restore_test;"
docker exec -i supabase-db pg_restore -U postgres -d restore_test --no-owner --no-privileges < "$LATEST" 2>&1 | tail -5
echo "(role/extension 관련 경고는 정상 — 행 수로 판정한다)"'
```

- [ ] **Step 2: 행 수 대조**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
for db in postgres restore_test; do
  echo "--- $db"
  docker exec -i supabase-db psql -U postgres -d $db -tAc "
    select '"'"'orders'"'"', count(*) from public.orders
    union all select '"'"'products'"'"', count(*) from public.products
    union all select '"'"'profiles'"'"', count(*) from public.profiles
    union all select '"'"'quotes'"'"', count(*) from public.quotes;"
done'
```

기대: 두 블록의 숫자가 **완전히 일치**. 하나라도 다르면 백업 절차에 결함이 있으니 Task 4로 돌아간다.

- [ ] **Step 3: 임시 DB 정리**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
docker exec -i supabase-db psql -U postgres -c "DROP DATABASE restore_test;"
docker exec -i supabase-db psql -U postgres -tAc "select datname from pg_database order by 1;"'
```

기대: 목록에 `restore_test`가 없다

---

### Task 6: 헬스체크와 텔레그램 알림

**Files:**
- Create: `ops/nas/healthcheck.sh` · `ops/nas/notify.env.example`
- Deploy to (NAS): `/volume1/docker/jsm/ops/healthcheck.sh` · `/volume1/docker/jsm/ops/notify.env`

**Interfaces:**
- Consumes: `notify.env`의 `TG_TOKEN`·`TG_CHAT`·`ANON_KEY`
- Produces: 5분 주기 실패 알림

**배경:** 기존 `agent-office`(18900)는 그룹 B 자산이므로 재활용하지 않는다(Spec §5.1). 컨테이너를 추가하지 않고 호스트 스크립트 + DSM 스케줄러로 처리한다. 봇도 신규 생성해 자격증명까지 분리한다.

- [ ] **Step 1: `[사용자 실행]` 텔레그램 봇 생성**

텔레그램에서 `@BotFather` → `/newbot` → 이름 지정 → **토큰 확보**. 새 봇과 1:1 대화를 시작한 뒤:

```bash
curl -s "https://api.telegram.org/bot<토큰>/getUpdates" | grep -o '"chat":{"id":[0-9-]*'
```

로 `chat_id`를 확보한다. 기존 알림 봇 토큰을 재사용하지 않는다 — 토큰 회전 시 그룹 B와 동시에 영향을 받아 분리 원칙이 깨진다.

- [ ] **Step 2: 환경변수 템플릿 작성**

`ops/nas/notify.env.example`:

```sh
# NAS 실제 파일은 /volume1/docker/jsm/ops/notify.env — 저장소에 커밋 금지
TG_TOKEN=123456:ABC-DEF...
TG_CHAT=123456789
ANON_KEY=eyJhbGciOi...
```

- [ ] **Step 3: 헬스체크 스크립트 작성**

`ops/nas/healthcheck.sh`:

```sh
#!/bin/sh
# NAS self-host Supabase + 앱 헬스체크. DSM 작업 스케줄러에서 5분 주기로 호출한다.
# 실패한 항목만 텔레그램으로 알린다. 정상이면 아무것도 보내지 않는다.
set -u

. /volume1/docker/jsm/ops/notify.env

BASE=http://localhost:8100
APP=http://localhost:13000
FAIL=""

check() {
  name=$1; url=$2; hdr=${3:-}
  if [ -n "$hdr" ]; then
    code=$(curl -s -o /dev/null -m 10 -w '%{http_code}' -H "$hdr" "$url" 2>/dev/null || echo 000)
  else
    code=$(curl -s -o /dev/null -m 10 -w '%{http_code}' "$url" 2>/dev/null || echo 000)
  fi
  [ "$code" = "200" ] || FAIL="$FAIL $name=$code"
}

check auth "$BASE/auth/v1/health"
check rest "$BASE/rest/v1/" "apikey: $ANON_KEY"
check app  "$APP/"

[ -z "$FAIL" ] && exit 0

curl -s -m 15 -X POST "https://api.telegram.org/bot$TG_TOKEN/sendMessage" \
  -d chat_id="$TG_CHAT" \
  -d text="[jsm] NAS 헬스체크 실패 —$FAIL ($(date '+%m-%d %H:%M'))" > /dev/null
exit 1
```

- [ ] **Step 4: NAS 배포 + 정상 경로 확인**

```bash
scp -P 2300 -i ~/.ssh/id_rsa ops/nas/healthcheck.sh bgg8988@gahusb.synology.me:/volume1/docker/jsm/ops/healthcheck.sh
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
chmod +x /volume1/docker/jsm/ops/healthcheck.sh
chmod 600 /volume1/docker/jsm/ops/notify.env
sh /volume1/docker/jsm/ops/healthcheck.sh; echo "exit=$?"'
```

기대: `exit=0`, 텔레그램 메시지 **없음**

(`notify.env`는 Step 1~2의 실제 값으로 `[사용자 실행]` 사전 생성해 둔다)

- [ ] **Step 5: 실패 경로 확인 — 의도적 중단**

알림이 실제로 오는지 확인하지 않으면 이 Task는 완료된 게 아니다.

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
cd /volume1/docker/jsm
docker compose stop auth
sh /volume1/docker/jsm/ops/healthcheck.sh; echo "exit=$?"
docker compose start auth
sleep 15
sh /volume1/docker/jsm/ops/healthcheck.sh; echo "복구후 exit=$?"'
```

기대: 첫 `exit=1` + **텔레그램에 `auth=` 실패 메시지 도착**, 복구 후 `exit=0`

- [ ] **Step 6: `[사용자 실행]` DSM 작업 스케줄러 등록**

- 작업 이름: `jsm-supabase-healthcheck`
- 사용자: `bgg8988`
- 일정: 매일 · 5분 간격 반복
- 명령: `sh /volume1/docker/jsm/ops/healthcheck.sh`

- [ ] **Step 7: 커밋**

`notify.env`(실제 값)는 절대 커밋하지 않는다. `.example`만 올린다.

```bash
git add ops/nas/healthcheck.sh ops/nas/notify.env.example
git commit -m "feat(ops): NAS 헬스체크 + 텔레그램 알림 (전용 봇, agent-office 미사용)"
```

---

### Task 7: 런북 작성

**Files:**
- Create: `docs/RUNBOOK-nas-supabase.md`

**Interfaces:**
- Consumes: Task 1~6에서 확정된 경로·명령
- Produces: 장애 시 참조할 단일 문서

**배경:** 현재 이 지식은 마이그레이션 플랜 문서에 서술형으로 흩어져 있어 급할 때 쓸 수 없다.

- [ ] **Step 1: 런북 작성**

`docs/RUNBOOK-nas-supabase.md`에 다음 섹션을 담는다. 각 항목은 **복붙 가능한 명령**이어야 한다.

1. **접속** — `ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me` + `export PATH=/usr/local/bin:$PATH`
2. **금지 사항** — Global Constraints의 금지 명령 블랙리스트와 `/volume1/docker/supabase` 함정을 최상단에 배치
3. **기동/정지/상태** — `cd /volume1/docker/jsm && docker compose up -d | stop | ps`
4. **SQL 실행** — `docker exec -i supabase-db psql -U postgres -d postgres < file.sql`
5. **Studio 온디맨드** — `docker compose --profile studio up -d studio meta` → 사용 후 `rm -s -f studio meta`
6. **백업/복원** — `ops/backup.sh` 위치와 스케줄(매일 04:10), 주 1회 로컬 PC 오프사이트 사본 명령(Task 4 Step 4), 복원 리허설 절차(Task 5)
7. **헬스체크** — `ops/healthcheck.sh`, 알림이 왔을 때 확인 순서: `docker ps` → `docker logs supabase-auth --tail 50` → `docker compose up -d`
8. **장애 대응 순서** — 컨테이너 4개 확인 → 로그 → 재기동 → 그래도 안 되면 `docker-compose.yml.orig` 롤백
9. **월간 점검** — 복원 리허설 1회, 이미지 업데이트는 분기 1회(직전 백업 필수)

- [ ] **Step 2: 런북대로 따라해보기**

작성자가 아닌 시각으로 3·4·5번 항목의 명령을 그대로 복붙 실행해 동작을 확인한다. 동작하지 않는 명령이 하나라도 있으면 런북을 고친다.

- [ ] **Step 3: 커밋**

```bash
git add docs/RUNBOOK-nas-supabase.md
git commit -m "docs(ops): NAS Supabase 운영 런북 (기동·백업·복원·장애 대응)"
```

---

# Phase 3 — 스키마 정합

> 실측 결과 클라우드와 NAS의 **스키마는 이미 일치**한다(client-portal·products-extend ALTER 모두 반영됨). 양쪽 모두 없는 것은 5개 테이블이고, 그 원인은 마이그레이션 7종이 어디에도 적용되지 않은 것이다. **NAS에만 적용한다.**

### Task 8: `service_settings` 마이그레이션 파일 생성

**Files:**
- Create: `supabase/migrations/2026-08-10-service-settings.sql`

**Interfaces:**
- Produces: `service_settings` 테이블. Task 9의 `2026-06-11-hide-legacy-services.sql`·`2026-07-02-phase0-cleanup.sql`·`2026-07-03-phase3a-music.sql`이 이 테이블에 의존한다

**배경:** `CLAUDE.md`가 숨김 서비스 토글의 근거로 문서화한 테이블인데 **마이그레이션 파일이 없다.** DDL은 `app/admin/services/page.tsx:126`의 화면 안내 코드 스니펫으로만 존재한다. `lib/service-visibility.ts`가 조회 실패 시 `false`(숨김)로 안전하게 처리하고 있어 지금까지 드러나지 않았다.

- [ ] **Step 1: 마이그레이션 파일 작성**

`app/admin/services/page.tsx`의 스니펫과 동일한 스키마로 만든다(화면 안내와 실제가 어긋나면 안 된다).

```sql
-- 2026-08-10: service_settings 테이블 정식화
-- 지금까지 마이그레이션 파일 없이 app/admin/services/page.tsx의 코드 스니펫으로만 존재했다.
-- lib/service-visibility.ts 는 조회 실패 시 false(숨김)로 폴백하므로, 이 테이블이 없어도
-- 사이트는 안전하게 동작했다. 아래 DDL은 그 폴백 동작을 명시적 데이터로 대체한다.
-- 적용 대상: NAS self-host 전용 (클라우드는 컷오버 후 폐기 예정)

CREATE TABLE IF NOT EXISTS service_settings (
  id          text PRIMARY KEY,
  name        text,
  description text,
  is_active   boolean DEFAULT true,
  order_index integer DEFAULT 0,
  updated_at  timestamptz DEFAULT now()
);

ALTER TABLE service_settings ENABLE ROW LEVEL SECURITY;

-- 공개 읽기: 가드(lib/service-visibility.ts)가 anon 컨텍스트에서 조회한다.
DROP POLICY IF EXISTS service_settings_read ON service_settings;
CREATE POLICY service_settings_read ON service_settings FOR SELECT USING (true);
```

- [ ] **Step 2: 커밋**

```bash
git add supabase/migrations/2026-08-10-service-settings.sql
git commit -m "feat(db): service_settings 마이그레이션 정식화 — 코드 스니펫으로만 존재하던 DDL"
```

---

### Task 9: 미적용 마이그레이션 NAS 적용

**Files:**
- Apply (NAS DB): 마이그레이션 8개 파일

**Interfaces:**
- Consumes: Task 8의 `2026-08-10-service-settings.sql`
- Produces: `service_settings` · `ad_channels` · `tarot_readings` · `ai_usage_log` · `music_tracks` 테이블과 `products['music_video']` 행

**🔴 순서 의존성이 있다.** 아래 순서를 지키지 않으면 실패한다.

| 순서 | 파일 | 의존 |
|---|---|---|
| 1 | `2026-08-10-service-settings.sql` | — |
| 2 | `2026-06-11-hide-legacy-services.sql` | service_settings |
| 3 | `2026-07-02-phase0-cleanup.sql` | service_settings |
| 4 | `2026-07-02-phase1-ad-channels.sql` | — |
| 5 | `2026-07-02-phase2-saju-tarot.sql` | — |
| 6 | `2026-07-03-phase3a-music.sql` | ai_usage_log(5) · service_settings |
| 7 | `2026-07-09-phase3b-music-video.sql` | music_tracks(6) |

**멱등성 주의:** 대부분 `IF NOT EXISTS` / `ON CONFLICT`로 안전하지만 `2026-07-03-phase3a-music.sql`의 `CREATE POLICY music_select_own`은 재실행 시 실패한다. **각 파일은 한 번만 적용한다.**

- [ ] **Step 1: 적용 전 백업**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me 'sh /volume1/docker/jsm/ops/backup.sh'
```

기대: `backup OK: ...`

- [ ] **Step 2: 마이그레이션 파일 NAS 전송**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me 'mkdir -p /volume1/docker/jsm/migrations'
scp -P 2300 -i ~/.ssh/id_rsa \
  supabase/migrations/2026-08-10-service-settings.sql \
  supabase/migrations/2026-06-11-hide-legacy-services.sql \
  supabase/migrations/2026-07-02-phase0-cleanup.sql \
  supabase/migrations/2026-07-02-phase1-ad-channels.sql \
  supabase/migrations/2026-07-02-phase2-saju-tarot.sql \
  supabase/migrations/2026-07-03-phase3a-music.sql \
  supabase/migrations/2026-07-09-phase3b-music-video.sql \
  bgg8988@gahusb.synology.me:/volume1/docker/jsm/migrations/
```

- [ ] **Step 3: 순서대로 적용**

`ON_ERROR_STOP=1`로 첫 실패에서 멈춘다.

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
cd /volume1/docker/jsm/migrations
for f in 2026-08-10-service-settings.sql \
         2026-06-11-hide-legacy-services.sql \
         2026-07-02-phase0-cleanup.sql \
         2026-07-02-phase1-ad-channels.sql \
         2026-07-02-phase2-saju-tarot.sql \
         2026-07-03-phase3a-music.sql \
         2026-07-09-phase3b-music-video.sql; do
  echo "=== $f"
  docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 < "$f" || { echo "FAILED at $f"; break; }
done'
```

기대: 7개 파일 모두 CREATE/INSERT/ALTER 출력, `FAILED` 없음

`2026-07-02-phase0-cleanup.sql`의 `DROP TABLE IF EXISTS ebay_search_history`는 **NAS에는 그 테이블이 없으므로 무해한 no-op**이다. (클라우드에 적용하면 남의 앱 데이터가 삭제된다 — Global Constraints 참조)

- [ ] **Step 4: 테이블 생성 검증**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
docker exec supabase-db psql -U postgres -d postgres -tAc "select tablename from pg_tables where schemaname='"'"'public'"'"' order by 1;"'
```

기대: 15개 — 기존 10개 + `ad_channels` · `ai_usage_log` · `music_tracks` · `service_settings` · `tarot_readings`

- [ ] **Step 5: 시드·컬럼 검증**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
docker exec supabase-db psql -U postgres -d postgres -tAc "
select '"'"'music_video 제품'"'"', count(*) from products where id='"'"'music_video'"'"'
union all select '"'"'music_tracks.video_status'"'"', count(*) from information_schema.columns where table_name='"'"'music_tracks'"'"' and column_name='"'"'video_status'"'"'
union all select '"'"'service_settings 행'"'"', count(*) from service_settings
union all select '"'"'music 숨김해제(0이어야)'"'"', count(*) from service_settings where id='"'"'music'"'"';"'
```

기대: `music_video 제품|1` · `music_tracks.video_status|1` · `service_settings 행|3` · `music 숨김해제(0이어야)|0`

`service_settings`가 3행인 근거: `hide-legacy-services`가 5행 INSERT(saju·music·gyeol·packages·lotto) → `phase0-cleanup`이 `packages` 삭제 → `phase3a-music`이 `music` 삭제 → 최종 **saju·gyeol·lotto 3행**. 다른 숫자가 나오면 적용 순서가 어긋난 것이다.

- [ ] **Step 6: RLS 정책 확인**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
docker exec supabase-db psql -U postgres -d postgres -tAc "
select tablename, policyname, cmd from pg_policies
where schemaname='"'"'public'"'"' and tablename in ('"'"'music_tracks'"'"','"'"'tarot_readings'"'"','"'"'ai_usage_log'"'"','"'"'service_settings'"'"')
order by tablename;"'
```

기대: `music_select_own`(music_tracks) 및 각 테이블 정책이 존재. 정책 없이 RLS만 켜진 테이블이 있으면 앱에서 조회가 전부 빈 배열이 되므로 마이그레이션 내용을 재확인한다.

---

# Phase 4 — 컷오버

> 여기서부터는 **운영 영향이 발생**한다. 각 Task 완료 후 롤백 가능 상태를 유지한다.

### Task 10: 앱 이미지 재빌드·배포

**Files:**
- Build from: `Dockerfile` (저장소 루트)
- Deploy to (NAS): `/volume1/docker/jsm-web`

**Interfaces:**
- Consumes: NAS `.env`의 `ANON_KEY`
- Produces: `app.jaengseung-made.com`에서 Phase 3b까지 반영된 최신 앱

- [ ] **Step 1: NAS ANON_KEY 확보**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me 'grep -m1 "^ANON_KEY=" /volume1/docker/jsm/.env | cut -d= -f2-'
```

- [ ] **Step 2: 로컬 빌드 후 Gitea 레지스트리 push**

NAS(Celeron)에서 빌드하지 않는다.

```bash
docker build \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=https://supa.jaengseung-made.com \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=<Step 1의 값> \
  -t gitea.gahusb.synology.me/gahusb/jsm-web:latest .
docker push gitea.gahusb.synology.me/gahusb/jsm-web:latest
```

- [ ] **Step 3: NAS에서 pull·재기동**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
cd /volume1/docker/jsm-web
docker compose pull && docker compose up -d
docker ps --filter name=jsm-web --format "{{.Names}}|{{.Status}}"'
```

기대: `jsm-web|Up ...`

- [ ] **Step 4: 앱 도메인 검증**

```bash
curl -s -o /dev/null -w "app = %{http_code}\n" -m 20 https://app.jaengseung-made.com/
curl -s -m 20 https://app.jaengseung-made.com/products | grep -c "음악 영상화" || echo "music_video 미노출"
```

기대: `app = 200`, Phase 3b 제품이 노출됨(Task 9 시드 반영 확인)

---

### Task 11: 최종 데이터 동기

**Files:**
- 없음 (NAS DB 조작)

**Interfaces:**
- Consumes: 클라우드 DB 접속 정보(`[사용자 실행]`으로 확보)
- Produces: 클라우드와 행 수가 일치하는 NAS DB

**배경:** 스키마는 이미 일치하므로 **데이터만** 동기한다. 2026-08-10 기준 차이는 `contact_requests` 1행뿐이지만, 컷오버 시점까지 누적된 분을 반영하기 위해 실행한다.

**⚠️ 순서 주의:** 이 Task는 Phase 3(Task 9) **이후**에 실행하되, `products`를 덮어쓰므로 Step 5에서 `music_video` 시드를 재적용한다.

- [ ] **Step 1: `[사용자 실행]` 클라우드 DB 접속정보 확보**

Supabase Dashboard → Project Settings → Database → Connection string(URI). 비밀번호는 URL에 넣지 말고 `PGPASSWORD`로 분리한다.

- [ ] **Step 2: 사전 백업**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me 'sh /volume1/docker/jsm/ops/backup.sh'
```

- [ ] **Step 3: 클라우드 선별 덤프 (NAS 컨테이너에서 실행)**

로컬 pg_dump 버전이 클라우드 PG 17.6보다 낮으면 거부당한다(2026-06-06에 겪은 문제). NAS의 `supabase-db`가 PG 17.6.1이므로 **거기서 클라우드로 접속해 덤프**한다.

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
docker exec -e PGPASSWORD="<클라우드 비밀번호>" supabase-db pg_dump \
  "postgresql://postgres.avickbbhyhlnqbbqfzws@<클라우드호스트>:5432/postgres" \
  --no-owner --no-privileges --data-only \
  -t public.profiles -t public.contact_requests -t public.quotes \
  -t public.project_milestones -t public.orders -t public.payments \
  -t public.products -t public.pack_files -t public.saju_records \
  -t public.survey_responses -t auth.users -t auth.identities \
  -Fc > /volume1/backup/jsm/cloud-sync.dump
ls -lh /volume1/backup/jsm/cloud-sync.dump'
```

기대: 수백 KB~수 MB 파일. `ebay_*`·`lotto_*`·`wk_*`는 **일부러 제외**했다(다른 앱 소유).

- [ ] **Step 4: NAS 대상 테이블 비우고 복원**

`auth.users` TRUNCATE CASCADE는 세션·리프레시 토큰도 지운다 → **기존 로그인 사용자는 재로그인이 필요하다.** 컷오버 시점이므로 허용 가능하다.

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
cd /volume1/docker/jsm
docker compose stop auth rest
docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "
TRUNCATE public.payments, public.orders, public.project_milestones, public.quotes,
         public.contact_requests, public.pack_files, public.products,
         public.saju_records, public.survey_responses, public.profiles
         RESTART IDENTITY CASCADE;
TRUNCATE auth.users CASCADE;"
docker exec -i supabase-db pg_restore -U postgres -d postgres --data-only --disable-triggers --no-owner --no-privileges < /volume1/backup/jsm/cloud-sync.dump 2>&1 | tail -5
docker compose up -d auth rest'
```

- [ ] **Step 5: 시드 재적용 (TRUNCATE로 지워진 분)**

`products`를 비웠으므로 Task 9에서 넣은 `music_video` 시드가 사라진다. 해당 문장만 재실행한다(`ON CONFLICT DO NOTHING`이라 안전).

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "
INSERT INTO products (id, name, price, category, is_active)
VALUES ('"'"'music_video'"'"', '"'"'음악 영상화'"'"', 30000, '"'"'software'"'"', true)
ON CONFLICT (id) DO NOTHING;"'
```

- [ ] **Step 6: 행 수 대조 검증**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me '
export PATH=/usr/local/bin:$PATH
docker exec supabase-db psql -U postgres -d postgres -tAc "
select '"'"'profiles'"'"', count(*) from profiles
union all select '"'"'contact_requests'"'"', count(*) from contact_requests
union all select '"'"'quotes'"'"', count(*) from quotes
union all select '"'"'project_milestones'"'"', count(*) from project_milestones
union all select '"'"'orders'"'"', count(*) from orders
union all select '"'"'payments'"'"', count(*) from payments
union all select '"'"'products'"'"', count(*) from products
union all select '"'"'saju_records'"'"', count(*) from saju_records
union all select '"'"'auth.users'"'"', count(*) from auth.users;"'
```

기대: 클라우드 실측값과 일치 — profiles 4 · contact_requests 1 이상 · quotes 4 · project_milestones 7 · orders 15 · payments 4 · products 29(28 + music_video) · saju_records 3 · auth.users 4

행 수가 하나라도 어긋나면 Step 2의 백업으로 복원하고 원인을 규명한다.

---

### Task 12: DNS 전환

**Files:**
- 없음 (DSM UI · Cloudflare 콘솔)

**Interfaces:**
- Consumes: Task 10의 가동 중인 `jsm-web`(13000), Task 11의 동기 완료된 DB
- Produces: `jaengseung-made.com`이 NAS에서 서빙

- [ ] **Step 1: `[사용자 실행]` DSM 역방향 프록시 규칙 추가**

DSM → 제어판 → 로그인 포털 → 고급 → 역방향 프록시 → **생성**(기존 규칙 편집·삭제 금지)

- 소스: `jaengseung-made.com` HTTPS 443 → 대상: `localhost` HTTP 13000
- 소스: `www.jaengseung-made.com` HTTPS 443 → 대상: `localhost` HTTP 13000

- [ ] **Step 2: `[사용자 실행]` Cloudflare TTL 낮추기**

`jaengseung-made.com`·`www` A 레코드 TTL을 **60초**로 변경. 최소 5분 대기해 기존 TTL이 만료되게 한다. 이 단계를 건너뛰면 롤백이 느려진다.

- [ ] **Step 3: 전환 직전 상태 기록**

```bash
curl -s -o /dev/null -w "전환전 = %{remote_ip}\n" -m 10 https://jaengseung-made.com/
```

기대: `216.198.79.1` (Vercel)

- [ ] **Step 4: `[사용자 실행]` A 레코드 전환**

Cloudflare에서 `jaengseung-made.com`·`www`의 A 레코드를 `216.198.79.1` → **`211.44.164.244`**로 변경. Proxy 상태는 기존과 동일(DNS only)하게 유지한다.

- [ ] **Step 5: 전파 확인**

```bash
for i in 1 2 3 4 5; do
  curl -s -o /dev/null -w "%{remote_ip}\n" -m 10 https://jaengseung-made.com/ || echo FAIL
  sleep 30
done
```

기대: `211.44.164.244`로 수렴

- [ ] **Step 6: `[사용자 실행]` Let's Encrypt 인증서 발급**

DSM → 제어판 → 보안 → 인증서 → 추가 → `jaengseung-made.com`(대체 이름 `www.jaengseung-made.com`). 80 포트가 외부에서 도달해야 발급된다. 발급 후 역방향 프록시 규칙에 인증서를 매핑한다.

- [ ] **Step 7: HTTPS 검증**

```bash
curl -s -o /dev/null -w "https = %{http_code} / ip = %{remote_ip}\n" -m 20 https://jaengseung-made.com/
curl -sI -m 20 https://jaengseung-made.com/ | grep -iE "^(server|x-vercel)" || echo "(Vercel 헤더 없음 = NAS 서빙 확인)"
```

기대: `https = 200 / ip = 211.44.164.244`, Vercel 헤더 없음

- [ ] **Step 8: 롤백 기준 명시**

Step 9(Task 13)의 기능 검증에서 **로그인 또는 주문 생성이 실패하면 즉시 롤백**한다. Cloudflare A 레코드를 `216.198.79.1`로 되돌린다(TTL 60초이므로 수 분 내 복구). 클라우드 Supabase와 Vercel은 아직 살아 있으므로 롤백 후 서비스가 그대로 동작한다.

---

### Task 13: 전 기능 검증

**Files:**
- 없음 (브라우저 수동 검증)

**Interfaces:**
- Consumes: Task 12의 전환 완료 상태

**배경:** 자동화하기 어려운 인증·결제 흐름이 포함되므로 브라우저 수동 검증이 필요하다. 하나라도 실패하면 Task 12 Step 8의 롤백을 실행한다.

- [ ] **Step 1: 비로그인 경로 자동 확인**

```bash
for p in / /outsourcing /products /showcase /work/saju /tarot /music /legal/terms; do
  printf "%-20s %s\n" "$p" "$(curl -s -o /dev/null -m 20 -w '%{http_code}' https://jaengseung-made.com$p)"
done
```

기대: 전부 200

- [ ] **Step 2: `[사용자 실행]` 인증 검증**

브라우저에서 `https://jaengseung-made.com/login`

- [ ] 이메일 로그인 성공
- [ ] 구글 OAuth 로그인 성공 (redirect가 `supa.jaengseung-made.com`으로 가고 되돌아오는지)
- [ ] 로그아웃 후 재로그인

Task 11에서 `auth.users`를 TRUNCATE CASCADE 했으므로 **기존 세션은 모두 만료**되어 있다. 재로그인이 정상 동작이다.

- [ ] **Step 3: `[사용자 실행]` 마이페이지 5탭**

`/mypage`에서 프로필 · 발주·진행 · 내 제품 · 주문 내역 · AI 기록 각 탭이 오류 없이 렌더되는지 확인. 특히 **AI 기록 탭**은 Task 9에서 새로 만든 `music_tracks`·`tarot_readings`를 조회하므로 이번 작업의 핵심 검증 지점이다.

- [ ] **Step 4: `[사용자 실행]` 주문 흐름**

`/products/[id]`에서 구매 신청 → `orders` 레코드 생성 → 입금 안내 메일 수신(Resend) 확인.

- [ ] **Step 5: `[사용자 실행]` AI 기능**

- [ ] `/work/saju` 사주 분석 (Gemini 호출)
- [ ] `/tarot` 3카드 + AI 인사이트
- [ ] `/music` 스토리→가사 생성 후 저장

세 기능 모두 `ai_usage_log`에 기록되므로 Task 9의 검증도 겸한다.

- [ ] **Step 6: `[사용자 실행]` 문의 접수**

`/outsourcing#contact`에서 의뢰 제출 → `public_token` 발급 → 고객 메일 수신 → `/track/[token]` 조회

- [ ] **Step 7: 헬스체크 정상 확인**

```bash
ssh -p 2300 -i ~/.ssh/id_rsa bgg8988@gahusb.synology.me 'sh /volume1/docker/jsm/ops/healthcheck.sh; echo "exit=$?"'
```

기대: `exit=0`

---

# Phase 5 — 이중 관리 종료

> **여기가 "이중 관리" 고통이 실제로 소멸하는 지점이다.** 슬림화로는 해결되지 않는다.

### Task 14: 단일 소스화

**Files:**
- Modify: `.env.local` (로컬, 커밋 대상 아님)
- Modify: `CLAUDE.md`
- Delete: `.env.local.cloud.bak` (로컬)

**Interfaces:**
- Consumes: Task 13의 검증 통과

- [ ] **Step 1: 로컬 `.env.local`을 NAS로 전환**

```bash
cp .env.local .env.local.pre-nas.bak
# NEXT_PUBLIC_SUPABASE_URL 을 https://supa.jaengseung-made.com 으로,
# NEXT_PUBLIC_SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY 를 NAS .env 값으로 교체
```

- [ ] **Step 2: 로컬 개발 서버 동작 확인**

```bash
npm run dev
# http://localhost:3000 에서 로그인 + /products 조회
```

기대: NAS Supabase로 붙어 정상 동작

- [ ] **Step 3: `CLAUDE.md` 규약 수정**

다음 두 곳을 고친다.

1. "## 개발 규칙" 섹션: `DB 마이그레이션은 클라우드 Supabase + NAS self-host **양쪽** 적용 필수` → **삭제**하고 다음으로 교체:
   ```
   - DB 마이그레이션은 NAS self-host Supabase **한 곳**에만 적용한다 (2026-08 컷오버로 클라우드 폐기).
     적용 방법과 순서는 `docs/RUNBOOK-nas-supabase.md` 참조.
   ```
2. "## 운영 주의사항" 섹션: `**DB 마이그레이션**: 클라우드 Supabase + NAS self-host **양쪽** 적용 필수` 및 `**NAS self-host 전환 진행 중**: 컷오버 전까지 Vercel 운영 유지` → 컷오버 완료 사실로 교체
3. "## 기술 스택"의 `**Deployment**: Vercel (NAS self-host 전환 진행 중, 컷오버 전 Vercel 운영)` → `**Deployment**: NAS self-host (Gitea registry → docker compose, `jaengseung-made.com`)`

- [ ] **Step 4: 백업본 정리**

```bash
rm .env.local.cloud.bak
```

- [ ] **Step 5: 커밋**

```bash
git add CLAUDE.md
git commit -m "docs: 컷오버 완료 — 마이그레이션 단일 소스화(NAS), Vercel 운영 표기 제거"
```

---

### Task 15: 클라우드·Vercel 정리

**Files:**
- 없음 (외부 콘솔)

**배경:** 안정화 기간 없이 정리하면 롤백 수단이 사라진다. **Task 13 통과 후 1~2주 관찰**하고 진행한다.

- [ ] **Step 1: 관찰 기간 중 확인 항목**

1~2주간 매일 확인한다.

- [ ] 헬스체크 알림이 오지 않음 (오면 원인 해결 후 기간 재시작)
- [ ] 일일 백업이 매일 생성됨: `ls -1t /volume1/backup/jsm/jsm-*.dump | head -3`
- [ ] `load average`의 IO 성분이 컷오버 전(2.52) 대비 악화되지 않음

- [ ] **Step 2: 복원 리허설 1회 (월간 점검 최초 실행)**

Task 5의 절차를 그대로 실행한다. 이번엔 컷오버 후 실데이터 기준이다.

- [ ] **Step 3: `[사용자 실행]` Vercel 프로젝트 정지**

Vercel 대시보드에서 자동 배포를 끄고 프로젝트를 일시 정지한다. **삭제하지 않는다** — 완전 정리는 다음 분기에 판단한다.

- [ ] **Step 4: `[사용자 실행]` 클라우드 Supabase 쟁승 테이블만 정리**

🔴 **프로젝트 자체를 해지하지 마라.** ebay·lotto·wk 앱이 같은 프로젝트를 쓰고 있다.

쟁승 소유 10개 테이블(`profiles`·`contact_requests`·`quotes`·`project_milestones`·`orders`·`payments`·`products`·`pack_files`·`saju_records`·`survey_responses`)만 정리 대상이며, **정리 전 클라우드 전체 덤프를 로컬에 보관**한다. `ebay_search_history`·`lotto_history`·`wk_*`는 손대지 않는다.

- [ ] **Step 5: 메모리 갱신**

`project_nas_selfhost.md`에 컷오버 완료 사실과 날짜를 기록하고, "다음 재개" 항목을 정리한다.

---

## 완료 조건 (Spec §10 대응)

- [ ] Supabase 스택이 4개 컨테이너로 가동, `/auth/v1/health`·`/rest/v1/` 200 — Task 3
- [ ] 스냅샷 diff에서 그룹 B·C 변화 0, 스모크 테스트 전후 동일 — Task 3 Step 6·7
- [ ] `pg_dump` 스케줄 가동 + 복원 리허설 성공 — Task 4·5
- [ ] 헬스체크가 의도적 중단을 텔레그램으로 알림 — Task 6 Step 5
- [ ] `docs/RUNBOOK-nas-supabase.md` 작성 — Task 7
- [ ] 미적용 마이그레이션 7종 NAS 적용, 5개 테이블 생성 — Task 9
- [ ] `jaengseung-made.com`이 NAS에서 서빙, 전 기능 검증 통과 — Task 12·13
- [ ] `.env.local` NAS 전환 + CLAUDE.md 양쪽 적용 규약 삭제 — Task 14

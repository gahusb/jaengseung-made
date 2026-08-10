# NAS Supabase 슬림화 + 컷오버 완료 — 설계

> 작성 2026-08-10. 근거: NAS 실물 전수 조사(SSH `bgg8988@gahusb.synology.me:2300`) + 코드 사용처 조사.
> 선행 문서: `2026-06-02-nas-selfhost-migration-design.md`(원 전환 설계) / `2026-06-02-nas-selfhost-migration.md`(플랜, Phase 6 ③에서 정지)

---

## 1. 배경과 진단

2026-06-08 이후 전환 작업이 Phase 6 ③(DNS 전환) 직전에서 멈췄다. 그 결과 현재는 **self-host로 갈아탄 상태가 아니라, 클라우드와 NAS 두 벌을 동시에 관리하는 상태**다.

실측 확인 (2026-08-10):

- `jaengseung-made.com` → Vercel(216.198.79.1)이 서빙 중 = 운영은 여전히 클라우드
- `supa.jaengseung-made.com` → NAS(211.44.164.244) Kong 401 = self-host 스택은 2개월째 정상 가동
- 로컬 `.env.local` → 클라우드 Supabase(`avickbbhyhlnqbbqfzws`)
- CLAUDE.md 규약: "DB 마이그레이션은 클라우드 + NAS **양쪽** 적용 필수"

CEO가 지목한 관리 고통 4가지: **컨테이너 과다 · 이중 관리 · 업데이트/장애 시 파손 · 백업 복구 불안**. 네 가지 모두 해당.

**진단: 이 스택을 어떻게 잘 관리할지의 문제가 아니라, 스택 자체가 이 앱에 과했다.** 앱이 실제로 쓰는 Supabase 기능은 Auth와 PostgREST 둘뿐인데 11개 컨테이너가 상주하고 있다.

| Supabase 기능 | 코드 사용 | 근거 |
|---|---|---|
| Auth (GoTrue) | 사용 | 22개 파일 |
| PostgREST + RLS | 사용 | 35개 파일 |
| Storage | **0건** | `.storage.from(` 없음 |
| Realtime | **0건** | `.channel(` 없음 (TopNav의 `subscribe`는 `onAuthStateChange`) |
| Edge Functions | **0건** | `functions.invoke` 없음 |

---

## 2. 결정

**데이터 주권 원칙은 유지한다**(2026-06-02 결정 재확인). 대신 스택을 대폭 슬림화하고, 멈춰 있는 컷오버를 완주해 이중 관리를 종료한다.

기각한 대안:

- **B안 (Postgres + Next.js 직결, Auth.js + Drizzle)** — 컨테이너 2개로 근본 단순화되지만 35개 파일 쿼리 + 22개 파일 인증 전면 재작성. 회원 4명·주문 15건 규모에서 수지가 안 맞는다. A안은 B안의 전제를 해치지 않으므로 향후 재검토 가능.
- **C안 (스택 유지 + 관리 도구 도입)** — 4대 고통 중 백업 하나만 해결. 컨테이너 수·이중 관리 그대로.

---

## 3. 실측 인벤토리 (2026-08-10)

### 3.1 그룹 A — 쟁승메이드 자산 (작업 대상)

| compose 프로젝트 | 디렉토리 | 컨테이너 | 메모리 |
|---|---|---|---|
| `supabase` | `/volume1/docker/jsm` | db · kong · auth · rest · storage · imgproxy · meta · studio · pooler · realtime · edge-functions (11) | 1,204 MiB |
| `jsm-web` | `/volume1/docker/jsm-web` | jsm-web | 86 MiB |

- compose 파일: `docker-compose.yml` + `docker-compose.pg17.yml`(override, `supabase/postgres:17.6.1.084`)
- 네트워크: `supabase_default` · `jsm-web_default`
- named volume: `supabase_db-config` · `supabase_deno-cache`
- **PG 데이터는 bind mount**: `/volume1/docker/jsm/volumes/db/data` (67.7 MB)
- 호스트 포트: 8100·8543(kong) · 6543(pooler, `0.0.0.0` 바인딩) · 13000(앱)
- DB 실측: 회원 4 · 주문 15 · 제품 28

### 3.2 그룹 B — gahusb 자산 (무접촉)

compose 프로젝트 `webpage` 17개: frontend(8080) · lotto(18000) · tarot-lab(18250) · saju-lab(18300) · stock(18500) · music-lab(18600) · insta-lab(18700) · realestate-lab(18800) · video-lab(18801) · image-lab(18802) · personal(18850) · agent-office(18900) · co-gahusb(18920) · packs-lab(18950) · travel-proxy(19000) · webpage-deployer(19010) · redis(6379)

### 3.3 그룹 C — 그 외 자산 (무접촉, 기존 문서 미기재)

| 프로젝트 | 컨테이너 |
|---|---|
| (라벨 없음) | gitea(3000·4022) · mariadb(32768) · portainer(8000·9000) |
| `file-server` | cloudflared · nginx-files |
| `slaymaple` | web(17300) · deployer(17310) |
| `10` | obsidian-livesync(5984) |
| 정지 상태 | palworld-server · saju-engine · nginx-1 |

고아 네트워크: `web-page-backend_default` · `runtime_default` · `10_default` · `tunnel-net` · `saju-engine_default`

### 3.4 리소스

```
Mem: 17Gi total / 4.7Gi used / 11Gi available    Swap 12Gi (781Mi 사용)
load average: 3.20, 3.68, 3.25  [IO: 2.52, 2.43, 2.06  CPU: 0.68, 1.25, 1.18]
/volume1: 3.5T 중 1.8T 사용 (51%)
```

**병목은 CPU가 아니라 디스크 IO다.** 2코어 기준 CPU 여유는 충분하고 load의 대부분이 IO wait. 슬림화의 실익은 CPU 확보가 아니라 컨테이너 7개분의 IO·메모리 churn 제거와 관리 표면 축소다.

### 3.5 분리 상태 판정

그룹 A는 그룹 B·C와 **compose 프로젝트 라벨·디렉토리·네트워크·볼륨·호스트 포트가 전부 분리**되어 있다. 라벨이 비었거나 섞인 jsm 컨테이너는 없다. redis(6379)는 그룹 B 전용이고 jsm은 사용하지 않으며, frontend(8080)도 그룹 B 전용이고 jsm은 DSM 역프록시를 쓴다.

**결론: 프로젝트 스코프만 지키면 구조적으로 침범이 불가능하다.**

---

## 4. 목표 아키텍처

### 4.1 남길 컨테이너 (4)

| 컨테이너 | 역할 | 메모리 |
|---|---|---|
| `db` (postgres 17.6.1) | 데이터 + RLS | 138.6 MiB |
| `kong` | `apikey` 검증 + `/auth` `/rest` 라우팅 | 181.0 MiB |
| `auth` (GoTrue) | 이메일 + 구글 OAuth | 14.9 MiB |
| `rest` (PostgREST) | `.from()` 쿼리 | 15.1 MiB |
| | **합계** | **349.6 MiB** |

### 4.2 제거할 컨테이너 (7)

| 컨테이너 | 메모리 | 근거 |
|---|---|---|
| studio | 195.8 MiB | 상시 불필요 → `--profile` 로 필요할 때만 |
| realtime | 149.8 MiB | 코드 사용 0건 |
| storage | 148.2 MiB | 코드 사용 0건 |
| pooler (supavisor) | 141.1 MiB | 앱은 PostgREST 경유. 부수적으로 6543 공개 바인딩도 해소 |
| imgproxy | 98.9 MiB | storage 부속 |
| meta | 97.3 MiB | studio 부속 |
| edge-functions | 23.7 MiB | 코드 사용 0건 |
| | **855 MiB 회수** | |

**결과: 11개 1,204 MiB → 4개 350 MiB (71% 감소)**

### 4.3 Kong을 남기는 근거

Kong을 빼고 DSM 역프록시에서 `/auth/v1`→gotrue, `/rest/v1`→postgrest로 경로 분기하는 구성도 가능하다. 그러나 그러면 anon key 검증이 사라지고 라우팅 로직이 DSM 설정 화면으로 흩어져, NAS 재부팅·DSM 업데이트 때 깨질 지점이 늘어난다. 컨테이너 1개로 그 복잡도를 가둬두는 편이 관리상 유리하다.

### 4.4 선행 설계 대비 정정

원 설계(2026-06-02)와 실물이 달랐던 지점:

1. **`analytics`(logflare)·`vector`는 이 스택에 존재하지 않는다.** 공식 compose 기준으로 "장애 원인이자 `depends_on` 함정"으로 지목했으나, 실제 compose에는 두 서비스가 정의조차 없다(`analytics` 문자열은 주석 1건). **슬림화 난이도가 예상보다 낮다.**
2. **compose 프로젝트명은 `jsm`이 아니라 `supabase`다.** 디렉토리명(`jsm`)과 불일치.
3. **PG 데이터는 named volume이 아니라 bind mount다.** `down -v`로는 삭제되지 않지만 `reset.sh`·`rm -rf`로는 삭제된다.
4. **edge-functions 컨테이너가 원 문서에 없었다.** 제거 대상에 추가.
5. **병목은 CPU가 아니라 IO다.**
6. 제품 수 25 → 28로 증가.

---

## 5. 운영 규약

1. **버전 고정** — 모든 이미지 `latest` 금지, 현재 동작 중인 태그로 핀(db는 이미 `17.6.1.084`로 고정됨). 업데이트는 분기 1회 수동, 직전 백업 필수.
2. **백업** — `pg_dump -Fc` 일 1회 cron → `/volume1/backup/jsm/` 14세대 + 주 1회 별도 볼륨 복사. 데이터 67.7 MB 기준 14세대 ≈ 1 GB. **IO가 병목이므로 새벽 한산 시간대 실행.**
3. **복원 리허설** — 월 1회, 빈 DB에 restore 후 행 수 대조. 복원해본 적 없는 백업은 백업이 아니다.
4. **헬스체크·알림** — 5분 간격 `/auth/v1/health`·`/rest/v1/` 200 확인, 실패 시 텔레그램. **jsm 전용 스크립트**(`/volume1/docker/jsm/ops/healthcheck.sh`) + 호스트 cron. 컨테이너 추가 0개, 그룹 B 무접촉.
5. **SQL 실행 수단 통일** — studio를 상시 내리므로 마이그레이션은 `docker exec -i supabase-db psql`로 고정. Studio는 필요할 때만 profile로 기동 후 즉시 정지.
6. **런북 1장** — `docs/RUNBOOK-nas-supabase.md`에 기동/정지/백업/복원/마이그레이션/장애 확인 순서를 집약. 현재 이 지식은 플랜 문서에 서술형으로 흩어져 있어 급할 때 쓸 수 없다.

### 5.1 agent-office 재활용 철회

원안은 헬스체크 알림에 기존 `agent-office`(18900, 그룹 B)를 재활용하는 것이었다. 이는 그룹 B 컨테이너의 설정·코드 수정을 요구하므로 **무손상 원칙과 충돌한다. 철회한다.** 대체안은 위 4항의 jsm 전용 cron 스크립트다.

**텔레그램 봇은 신규 생성한다**(기존 봇 토큰 재사용 안 함). 토큰·chat_id는 jsm 전용 `.env`에만 두어 그룹 B와 자격증명까지 완전히 분리한다. 기존 봇을 공유하면 토큰 회전 시 양쪽이 동시에 영향을 받아 분리 원칙이 깨진다.

---

## 6. 자산 무손상 규칙 (G1~G8)

### G1. 스코프 강제

모든 compose 명령은 반드시 다음 형태로만 실행한다.

```bash
cd /volume1/docker/jsm && docker compose -p supabase \
  -f docker-compose.yml -f docker-compose.pg17.yml <명령>
```

`-f` 2개를 빠뜨리면 PG17 오버라이드가 풀려 PG15 이미지로 기동을 시도하다 실패한다. 경로 없는 전역 `docker` 명령은 금지.

### G2. 금지 명령

```
sh reset.sh                                       ← 1순위. PG 데이터 bind mount 삭제
/volume1/docker/supabase 에서의 모든 compose 명령   ← 저장소 클론이지 실행 스택이 아님
docker system prune / volume prune / network prune / image prune -a
docker stop $(docker ps -q)  ·  docker rm -f $(docker ps -aq)
rm -rf /volume1/docker/jsm/volumes/db/data
```

**`/volume1/docker/supabase` 함정**: 이 디렉토리는 Supabase 공식 저장소 클론(`.git`·`.github`·`.cursor` 포함)이고 실행 스택이 아니다. 실행 스택은 `/volume1/docker/jsm`이다. **이름이 직관과 정반대**라 "supabase를 손보자"며 잘못된 디렉토리에서 명령을 치면 동일 프로젝트명(`supabase`)을 물어 가동 중인 스택을 건드릴 수 있다. 이번 작업 최대 위험.

`prune` 계열은 소유 프로젝트를 가리지 않는다. 특히 `image prune -a`는 정지 상태인 그룹 C 컨테이너(palworld·saju-engine)의 이미지를 지워 재기동 불능을 만들고, `network prune`은 고아 네트워크와 함께 사용 중인 것까지 위협한다.

### G3. 사전 백업 3종 (작업 전 필수)

- `docker compose ... config > compose-before.yml` + 기존 `docker-compose.yml.bak`·`.oauth.bak` 보존 확인
- `pg_dump -Fc` 1회 (67.7 MB, 수 초)
- `docker ps -a` · `docker volume ls` · `docker network ls` 스냅샷

### G4. 삭제는 이름 명시로만

```bash
docker compose -p supabase rm -s -f studio realtime storage imgproxy meta functions supavisor
```

와일드카드·prune 금지. `--remove-orphans`는 프로젝트 라벨 스코프 내에서만 동작하나 `-p`를 빠뜨리면 스코프가 어긋나므로 항상 명시한다.

### G5. 호스트 포트 순감소

6543 반납, 신규 개방 0. 그룹 B·C와 충돌 가능성 없음.

### G6. 백업 경로 분리

`/volume1/backup/jsm/`. 그룹 B·C 경로에 쓰지 않는다.

### G7. DSM UI는 추가만

역프록시 규칙·인증서는 신규 추가만 하고 기존 항목 편집·삭제 금지. 작업 전 규칙 목록 스크린샷 보관.

### G8. 사후 검증 — 무손상 증명

- 스냅샷 diff로 **그룹 B·C 라인 변화 0** 확인 (이것이 무손상의 유일한 객관적 증거)
- 그룹 B·C 스모크 테스트: 8080 · 18000 · 18500 · 18600 · 18900 · 3000 · 9000 응답이 작업 전과 동일

---

## 7. 컷오버 및 데이터 재동기

### 7.1 순서 원칙

**슬림화 → 데이터 재동기 → 컷오버.** 현재 NAS 스택은 운영 트래픽이 0이므로 트래픽을 받기 전에 스택 개조를 끝내는 것이 안전하다.

### 7.2 데이터 재동기는 덤프 재복원으로 한다

NAS DB는 2026-06-08 스냅샷이고, 이후 클라우드에만 적용된 마이그레이션이 **9건**이다.

```
2026-06-11-hide-legacy-services.sql
2026-06-12-client-portal.sql
2026-06-12-migrate-pack-purchases.sql
2026-06-12-products-extend.sql
2026-07-02-phase0-cleanup.sql
2026-07-02-phase1-ad-channels.sql
2026-07-02-phase2-saju-tarot.sql
2026-07-03-phase3a-music.sql
2026-07-09-phase3b-music-video.sql
```

9건을 순차 재생하지 않는다. `2026-06-12-products-extend.sql`은 CLAUDE.md에 **"pack_files 백필 UPDATE 재실행 금지"** 경고가 붙어 있고 `migrate-pack-purchases.sql`도 데이터 이관성이라, 순차 적용은 중복 데이터를 만들 위험이 실재한다. 클라우드를 SSOT로 두고 통째로 덤프→복원하면 스키마와 데이터가 한 번에 정합해지며, 2026-06-08에 이미 성공한 절차(`auth` 스키마 포함 덤프)의 재실행이라 검증된 경로다.

**NAS 현재 데이터(회원 4·주문 15·제품 28)는 폐기하고 클라우드 최신본으로 덮어쓴다.** (CEO 승인 2026-08-10)

### 7.3 컷오버 절차

1. 슬림 스택 전환 + 검증 (`/auth/v1/health` · `/rest/v1/` 200)
2. 클라우드 최신 덤프 → NAS 복원
3. 앱 이미지 재빌드(`NEXT_PUBLIC_SUPABASE_URL=https://supa.jaengseung-made.com`) → Gitea push → NAS pull → 13000 기동
4. DSM 역프록시 `jaengseung-made.com`·`www` → 13000
5. Cloudflare TTL 60초로 낮춘 뒤 A 레코드 `216.198.79.1` → `211.44.164.244`
6. DSM Let's Encrypt 발급 (80 도달 선행 확인)
7. 검증: 이메일·구글 로그인 / 마이페이지 5탭 / 주문 생성 / 사주 · 타로 · 음악 / 문의 메일
8. 안정 1~2주 후 Vercel 정지 + 클라우드 Supabase의 쟁승 테이블 정리
9. 로컬 `.env.local`을 NAS로 전환, `.env.local.cloud.bak` 폐기
10. **CLAUDE.md의 "클라우드 + NAS 양쪽 적용 필수" 규약 삭제** → 마이그레이션 단일 소스화

9~10번이 "이중 관리" 고통이 실제로 소멸하는 지점이다. 슬림화로는 해결되지 않고 컷오버 완주로만 사라진다.

**주의**: 클라우드 Supabase 프로젝트는 ebay·lotto·wk와 공유한다. 쟁승 관련 테이블만 정리하고, 프로젝트 자체 해지는 그 앱들 정리 후에 한다.

---

## 8. 리스크와 롤백

| 리스크 | 대응 |
|---|---|
| 슬림화 후 스택이 안 뜸 | `docker-compose.yml.bak` 존재. 운영 트래픽 0이라 실패해도 손실 없음 |
| `-f pg17` 누락으로 PG15 기동 시도 | G1로 명령 형태 고정. 실패해도 데이터는 bind mount에 보존 |
| 로그 수집 상실 | GoTrue·PostgREST 모두 stdout 로깅 → `docker logs`로 충분 |
| 구글 OAuth 재검증 | redirect는 `supa.jaengseung-made.com` 그대로라 변경 없음. 앱 도메인 쪽 `ADDITIONAL_REDIRECT_URLS`만 확인 |
| 덤프 복원 실패 | 복원 전 NAS·클라우드 양쪽 덤프 보관. 클라우드는 정리 전까지 원본으로 생존 |
| DNS 전환 후 인증서 미발급 | 80 도달 선행 확인. 실패 시 A 레코드 `216.198.79.1` 복구 — TTL 60초라 수 분 내 롤백 |
| IO 부하 | 슬림화로 컨테이너 7개분 감소가 앱 컨테이너 추가를 상쇄. 백업 cron은 한산 시간대 |
| **NAS 다운 = 전체 다운** | self-host 선택의 본질적 비용. 이중화가 아니라 백업 + 텔레그램 알림으로 복구 시간을 관리하는 방식으로 **감수한다** (CEO 승인 2026-08-10) |

---

## 9. 비목표 (YAGNI)

- storage·realtime·edge-functions는 실제로 쓰게 될 때 컨테이너를 다시 붙인다. 지금 대비하지 않는다.
- HA·이중화 없음.
- Coolify 등 PaaS 도입 없음.
- 그룹 C 자산(정지 상태 palworld·saju-engine·nginx-1 포함) 정리는 이 작업 범위 밖이다. 건드리지 않는다.
- B안(Postgres 직결)은 A안이 관리 부담을 해소하지 못할 때 재검토한다.

---

## 10. 완료 조건

- [ ] Supabase 스택이 4개 컨테이너로 가동, `/auth/v1/health`·`/rest/v1/` 200
- [ ] 스냅샷 diff에서 그룹 B·C 변화 0, 스모크 테스트 전후 동일
- [ ] `pg_dump` cron 가동 + 복원 리허설 1회 성공
- [ ] 헬스체크 스크립트가 텔레그램으로 실패를 알림 (의도적 중단으로 검증)
- [ ] `docs/RUNBOOK-nas-supabase.md` 작성
- [ ] `jaengseung-made.com`이 NAS에서 서빙, 전 기능 검증 통과
- [ ] `.env.local` NAS 전환 + CLAUDE.md 양쪽 적용 규약 삭제

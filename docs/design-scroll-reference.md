# 공개 사이트 스크롤 디자인 기준

## 프로젝트 성격

쟁승메이드는 단일 SaaS 앱의 가입 페이지보다 **서비스와 소프트웨어를 함께 파는 제품 스튜디오**에 가깝다. 웹사이트 제작 패키지와 실제 데모가 주 상품이고, 완성 소프트웨어·맞춤 개발·Labs가 신뢰를 보강한다. 문의 후 견적·진행 조회·마이페이지까지 온라인에서 이어지므로 SaaS식 제품 설명과 명확한 전환 동선이 잘 맞는다.

## 참고한 사례

- [Stripe Payments](https://stripe.com/payments): 큰 약속에서 사용 장면, 세부 기능, 가격, 최종 행동으로 이어지는 긴 제품 설명의 순서. 이 사이트에는 **약속 → 패키지 → 실제 예시 → 진행 방식 → 문의**의 연결을 적용한다.
- [Linear Features](https://linear.app/features), [Linear 디자인 설명](https://linear.app/now/behind-the-latest-design-refresh): 화면의 정보 밀도를 유지하면서도 핵심 콘텐츠가 먼저 읽히도록 하는 위계와 조용한 경계선. 이 사이트에는 실제 데모를 시각적 중심에 두고 보조 정보의 채도를 낮추는 방식을 적용한다.
- [Framer Scroll Effects](https://www.framer.com/blog/scroll-effects/): 섹션이 화면에 들어올 때 같은 영역의 시각 요소를 바꾸는 스크롤 전환. 이 사이트에는 고정된 브라우저 미리보기와 세 개의 설명 단계를 연결한다.
- [Framer 성능 가이드](https://www.framer.com/help/articles/site-optimization/): 첫 화면의 핵심 콘텐츠는 스크롤 애니메이션에 의존시키지 않고, 효과와 그림자를 절제한다.

## 이 프로젝트에 적용한 기준

1. 홈의 실제 데모를 스크롤 이야기의 주인공으로 삼는다. 각 단계에서 미리보기와 문구가 함께 바뀌며, 데모를 직접 열고 해당 구성으로 문의할 수 있다.
2. 데스크톱은 미리보기를 고정하고 설명을 세로로 읽는다. 모바일은 각 설명 밑에 미리보기를 배치해 스크롤을 방해하지 않는다.
3. 카드의 반복적인 부유 효과를 줄이고, 번호·경계선·타이포그래피로 정보 위계를 만든다.
4. 기존 `--jsm-*` 색상 토큰을 유지한다. 장식용 그라디언트·블러를 추가하지 않는다.
5. 모션 감소 설정에서는 전환을 즉시 처리한다. 모든 내용과 링크는 애니메이션 없이도 접근할 수 있다.

관련 구현: `app/components/showroom/ScrollShowcase.tsx`, `app/page.tsx`, `app/globals.css`, `app/components/showroom/PackageCards.tsx`, `app/components/showroom/DemoGallery.tsx`.

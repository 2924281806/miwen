/* 右侧栏 */
"use client";
import { useRouterPush } from "@/app/utils/routes";
import {
  HighlightTwoTone,
  PlusOutlined,
  UserOutlined,
} from "@ant-design/icons";
import styles from "./index.module.scss";
import SearchHot from "./searchHot";

export default function SiderRight() {
  const routePush = useRouterPush();
  const handleWriteClick = () => {
    routePush("topics/write");
  };

  return (
    <div className={styles["sider-right"]}>
      {/* 创作中心卡片 */}
      <div className={styles.creationCard}>
        <div className={styles.creationHead}>
          <UserOutlined className={styles.creationIcon} />
          <span className={styles.creationTitle}>创作中心</span>
        </div>
        <div className={styles.creationBanner}>
          <div className={styles.creationText}>
            <div className={styles.creationBannerTitle}>
              开启你的觅问创作之旅
            </div>
            <div className={styles.creationBannerDesc}>
              快来成为觅问创作者吧~
            </div>
          </div>
          <HighlightTwoTone className={styles.creationMascot} />
        </div>
        <button
          type="button"
          className={styles.creationBtn}
          onClick={() => handleWriteClick()}
        >
          <PlusOutlined />
          开始创作
        </button>
      </div>
      {/* 大家都在搜卡片 */}
      <SearchHot />
    </div>
  );
}

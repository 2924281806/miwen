// 用户主页（他人主页）：样式对齐设计稿
"use client";
import { PlainText, SafeHtml } from "@/app/components/Dompurify";
import {
  followUser,
  getFollowersList,
  getFollowingList,
  getJoinForumList,
  getPostList,
  listCommentsByUid,
  listFavoriteTopicsByUid,
  otherUserInfo,
  unfollowUser,
} from "@/app/lib/api";
import { useUserStore } from "@/app/store/userStore";
import type { ForumListDto } from "@/app/types/forum";
import type { CreatePostDto } from "@/app/types/topic";
import type { UserInfo } from "@/app/types/user";
import { useRouterPush } from "@/app/utils/routes";
import {
  HighlightOutlined,
  PlusOutlined,
  UserOutlined,
} from "@ant-design/icons";
import {
  Avatar,
  Button,
  Empty,
  message,
  Modal,
  Pagination,
  Typography,
} from "antd";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./user.module.scss";

export type TabKey = "topics" | "answer" | "group" | "favorite";
export type TabItem = CreatePostDto | ForumListDto;

interface TabMeta {
  key: TabKey;
  label: string;
}

/** tab 元信息：静态定义在模块层，不随渲染重建，也不放进 state */
const TAB_META: TabMeta[] = [
  { key: "topics", label: "帖子" },
  { key: "answer", label: "回答" },
  { key: "group", label: "圈子" },
  { key: "favorite", label: "收藏" },
];

interface TabState {
  count: number;
  page: number;
  list: TabItem[];
}

/** 每个 tab 独立的状态，请求结果按 key 合并，互不覆盖 */
const createInitialTabs = (): Record<TabKey, TabState> => ({
  topics: { count: 0, page: 1, list: [] },
  answer: { count: 0, page: 1, list: [] },
  group: { count: 0, page: 1, list: [] },
  favorite: { count: 0, page: 1, list: [] },
});

/** 各 tab 加载失败时的提示语 */
const TAB_ERROR_MSG: Record<TabKey, string> = {
  topics: "获取用户帖子失败",
  answer: "获取用户评论失败",
  group: "获取用户圈子失败",
  favorite: "获取用户收藏帖子失败",
};

const FOLLOW_STATUS: Record<number, string> = {
  0: "关注",
  1: "已关注",
  2: "互相关注",
};

export default function UserProfile() {
  const { uid } = useParams();
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [following, setFollowing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>("topics");
  const [tabsData, setTabsData] =
    useState<Record<TabKey, TabState>>(createInitialTabs);
  // 展开全文状态
  const [expandMap, setExpandMap] = useState<Record<number, boolean>>({});
  // 关注弹窗状态
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [followersList, setFollowersList] = useState<UserInfo[]>([]);

  const currentUserInfo = useUserStore((state) => state.userInfo);
  const routePush = useRouterPush();
  // 用 ref 读取最新 tabsData，避免 effect 因 tabsData 变化而反复触发
  const tabsRef = useRef(tabsData);
  tabsRef.current = tabsData;

  /** 加载指定 tab 的数据：按 key 合并进 state，避免并发请求整份覆盖 */
  const loadTab = useCallback(
    async (key: TabKey, page: number) => {
      if (!uid) return;
      try {
        let total = 0;
        let list: TabItem[] = [];
        if (key === "topics") {
          const res = await getPostList({
            uid: Number(uid),
            page,
            pageSize: 10,
          });
          if (res?.code !== 200 || !res.data) return;
          total = res.data.total || 0;
          list = res.data.lists || [];
        } else if (key === "answer") {
          const res = await listCommentsByUid({
            uid: Number(uid),
            page,
            pageSize: 10,
          });
          if (res?.code !== 200 || !res.data) return;
          total = res.data.total || 0;
          list = res.data.lists || [];
        } else if (key === "group") {
          const res = await getJoinForumList({
            uid: Number(uid),
            page,
            pageSize: 10,
          });
          if (res?.code !== 200 || !res.data) return;
          total = res.data.total || 0;
          list = res.data.lists || [];
        } else {
          const res = await listFavoriteTopicsByUid({
            uid: Number(uid),
            page,
            pageSize: 10,
          });
          if (res?.code !== 200 || !res.data) return;
          total = res.data.total || 0;
          list = res.data.lists || [];
        }
        setTabsData((prev) => ({
          ...prev,
          [key]: { count: total, page, list },
        }));
      } catch {
        message.error(TAB_ERROR_MSG[key]);
      }
    },
    [uid],
  );

  useEffect(() => {
    // TAB_META.forEach((tab) => loadTab(tab.key, 1));

    const state = tabsRef.current[activeTab];
    if (state.list.length === 0 && state.count === 0) {
      loadTab(activeTab, state.page);
    }
  }, [activeTab, uid, loadTab]);

  useEffect(() => {
    if (!uid) return;
    otherUserInfo(String(uid))
      .then((res) => {
        if (res?.code === 200 && res.data) {
          setUserInfo(res.data);
          setFollowing(Number(res.data.is_follow) === 1);
        }
      })
      .catch(() => {
        message.error("获取用户信息失败");
      });

    // 切换用户时重置全部 tab，再并行加载，各自按 key 合并互不影响
    setTabsData(createInitialTabs());
  }, [uid]);
  // 切换关注状态
  const toggleFollow = async () => {
    if (!userInfo) return;
    try {
      if (following) {
        const res = await unfollowUser(Number(userInfo.uid));
        if (res?.code === 200) {
          setFollowing(false);
          message.success("已取消关注");
        } else {
          message.error(res?.msg || "取消关注失败");
        }
      } else {
        const res = await followUser(Number(userInfo.uid));
        if (res?.code === 200) {
          setFollowing(true);
          message.success("关注成功");
        } else {
          message.error(res?.msg || "关注失败");
        }
      }
    } catch {
      message.error("操作失败，请稍后重试");
    }
  };
  // 跳转修改资料页面
  const updateUserInfo = () => {
    routePush(`/user/settings`);
  };
  // 切换展开全文状态
  const toggleExpand = (id: number) => {
    setExpandMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderContent = (
    key: number,
    href: string,
    title: string,
    content: string,
  ) => (
    <div className={styles.card} key={key}>
      <h2 className={styles.cardTitle}>
        <Link href={href}>{title}</Link>
      </h2>
      <div className={styles.cardBody}>
        <Typography.Paragraph
          ellipsis={{
            rows: 3,
            expandable: true,
            expanded: expandMap[key],
            symbol: "阅读全文",
            onExpand: () => toggleExpand(key),
          }}
        >
          {expandMap[key] ? <SafeHtml html={content} /> : PlainText(content)}
        </Typography.Paragraph>
      </div>
    </div>
  );
  // 分页改变时触发：只重新加载当前 tab 的指定页
  const onChangePage = (page: number) => {
    loadTab(activeTab, page);
  };

  const currentData = tabsData[activeTab];

  const renderItem = (item: TabItem) => {
    if (activeTab === "topics") {
      const topic = item;
      return renderContent(
        topic.topic_id,
        `/topics/${topic.topic_id}`,
        topic.title,
        topic.content,
      );
    } else if (activeTab === "group") {
      const group = item;
      return renderContent(
        group.forum_id,
        `/group/${group.forum_id}`,
        group.name || "",
        group.description || "",
      );
    } else if (activeTab === "answer") {
      const answer = item;
      return renderContent(
        answer.comment_id,
        `/topics/${answer.topic_id}`,
        answer.topicTitle || "回复",
        answer.content,
      );
    } else {
      const favorite = item;
      return renderContent(
        favorite.topic_id,
        `/topics/${favorite.topic_id}`,
        favorite.title,
        favorite.content,
      );
    }
  };

  // 切换私信状态
  const toggleMessage = (isSameUser: boolean) => {
    if (isSameUser) {
      routePush(`/chat`);
      return;
    }
    routePush(`/chat?uid=${userInfo?.uid}`);
  };

  const handleUnfollowUser = async (uid: number) => {
    const res = await unfollowUser(uid);
    if (res?.code === 200) {
      setFollowing(false);
      message.success("已取消关注");
      setFollowersList((prev) =>
        prev.map((item) =>
          parseInt(item.uid) === uid ? { ...item, is_follow: 0 } : item,
        ),
      );
    } else {
      message.error(res?.msg || "取消关注失败");
    }
  };

  const handleFollowUser = async (uid: number) => {
    const res = await followUser(uid);
    if (res?.code === 200) {
      setFollowing(true);
      const is_follow = Number(res.data);
      message.success("关注成功");
      setFollowersList((prev) =>
        prev.map((item) =>
          parseInt(item.uid) === uid ? { ...item, is_follow } : item,
        ),
      );
    } else {
      message.error(res?.msg || "关注失败");
    }
  };

  const followingList = async (type: string) => {
    if (!userInfo?.uid) return;
    const res = await (
      type === "following" ? getFollowingList : getFollowersList
    )(Number(userInfo.uid));
    if (res?.code === 200) {
      setIsModalOpen(true);
      setFollowersList(res.data);
    } else {
      message.error(res?.msg || "获取关注列表失败");
    }
  };

  const followDialog = () => {
    return (
      <Modal
        title="用户列表"
        closable={{ "aria-label": "Custom Close Button" }}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
      >
        <div className={styles.hotList}>
          {followersList.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="暂无数据"
            />
          ) : (
            followersList.map((item, index) => (
              <div key={index} className={styles.hotItem}>
                <Avatar
                  className={styles.avatar}
                  icon={<UserOutlined />}
                  size={48}
                  src={userInfo?.avatar || undefined}
                  alt={userInfo?.nickname || ""}
                />
                <div className={styles.itemBody}>
                  <div
                    className={styles.itemTitle}
                    onClick={() => routePush(`/user/${item.uid}`)}
                  >
                    {item.username}
                  </div>
                </div>
                {String(item.uid) === userInfo?.uid ? null : (
                  <div>
                    <Button
                      color="primary"
                      variant="outlined"
                      icon={item?.is_follow ? "" : <PlusOutlined />}
                      className={item?.is_follow ? styles.followed : ""}
                      onClick={() => {
                        if (item?.is_follow) {
                          handleUnfollowUser(parseInt(item.uid));
                        } else {
                          handleFollowUser(parseInt(item.uid));
                        }
                      }}
                    >
                      {FOLLOW_STATUS[item?.is_follow || 0]}
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </Modal>
    );
  };

  return (
    <div className={styles.profilePage}>
      <div className={styles.topCard}>
        {/* 封面横幅 */}
        <div className={styles.cover}>
          <img src="/images/user-bg.png" alt={userInfo?.nickname || ""} />
        </div>

        {/* 资料区：头像 + 昵称 + 关注按钮 */}
        <div className={styles.profileRow}>
          <Avatar
            className={styles.avatar}
            icon={<UserOutlined />}
            size={110}
            src={userInfo?.avatar || undefined}
            alt={userInfo?.nickname || ""}
          />
          <div className={styles.identity}>
            <div className={styles.nicknameContainer}>
              <h1 className={styles.nickname}>{userInfo?.nickname || ""}</h1>
              {userInfo?.created_at && (
                <div className={styles.detailItem}>
                  <span className={styles.detailLabel}>注册时间:</span>
                  {userInfo.created_at.slice(0, 10)}
                </div>
              )}
            </div>
            {userInfo?.signature && (
              <div className={styles.signature}>
                个人简介：
                <span className={styles.signatureText}>
                  {userInfo?.signature || ""}
                </span>
              </div>
            )}
          </div>
          <div className={styles.followBtn}>
            {userInfo?.uid === currentUserInfo?.uid ? (
              <Button className={styles.follow} onClick={updateUserInfo}>
                修改资料
              </Button>
            ) : (
              <Button
                className={`${styles.follow} ${following ? styles.followed : ""}`}
                onClick={toggleFollow}
              >
                {following ? "已关注" : "+关注"}
              </Button>
            )}
            <Button
              className={styles.messageBtn}
              onClick={() =>
                toggleMessage(userInfo?.uid === currentUserInfo?.uid)
              }
            >
              去私信
            </Button>
          </div>
        </div>

        {/* tab 导航 */}
        <div className={styles.tabsRow}>
          {TAB_META.map((tab) => (
            <span
              className={`${styles.tabItem} ${activeTab === tab.key ? styles.active : ""}`}
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </span>
          ))}
        </div>
      </div>
      {/* 内容区：左主右辅 */}
      <div className={styles.contentRow}>
        <div className={styles.mainCol}>
          {currentData.list.length > 0 ? (
            <div className={styles.pagination}>
              {currentData.list.map((item) => renderItem(item))}
              {currentData.count > 10 && (
                <Pagination
                  current={currentData.page}
                  pageSize={10}
                  total={currentData.count}
                  onChange={onChangePage}
                />
              )}
            </div>
          ) : (
            <div className={styles.emptyState}>
              <img src="/images/user-data.svg" alt="" />
              <p className={styles.emptyText}>暂无数据</p>
            </div>
          )}
        </div>
        <div className={styles.sideCol}>
          {/* 创作中心 */}
          <div className={styles.creatorCard}>
            <div className={styles.creatorHead}>
              <span className={styles.creatorIcon}>
                <HighlightOutlined />
              </span>
              <span className={styles.creatorTitle}>创作中心</span>
            </div>
            <div className={styles.creatorBanner}>
              <div>
                <p className={styles.bannerTitle}>开启你的创作之旅</p>
                <p className={styles.bannerSub}>快来成为创作者吧～</p>
              </div>
              <img src="/images/write.svg" alt="" />
            </div>
            <Button
              block
              className={styles.startBtn}
              onClick={() => {
                routePush(`/topics/write`);
              }}
            >
              <PlusOutlined />
              开始创作
            </Button>
          </div>

          {/* 关注了 / 关注者 */}
          <div className={styles.statsCard}>
            <div className={styles.statsItem}>
              <span className={styles.statsLabel}>关注人数</span>
              <strong
                className={styles.statsValue}
                onClick={() => followingList("following")}
              >
                {userInfo?.following || 0}
              </strong>
            </div>
            <div className={styles.statsItem}>
              <span className={styles.statsLabel}>粉丝</span>
              <strong
                className={styles.statsValue}
                onClick={() => followingList("followers")}
              >
                {userInfo?.followers || 0}
              </strong>
            </div>
          </div>
        </div>
      </div>
      {followDialog()}
    </div>
  );
}

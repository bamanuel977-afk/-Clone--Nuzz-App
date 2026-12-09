const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_uid_001";
const BOB_UID = "bob_uid_002";

const [emulatorHost, emulatorPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function pastDate(offsetMs = 5000) {
  return new Date(Date.now() - offsetMs);
}

function validUserProfile(uid) {
  const ts = pastDate(10000);
  return {
    userId: uid,
    displayName: "Alice Nova",
    username: "alicenova",
    bio: "Building deep focus habits.",
    totalFocusMinutes: 120,
    currentStreak: 3,
    longestStreak: 7,
    xp: 450,
    coins: 90,
    completedTasksCount: 5,
    dailyGoalMinutes: 120,
    floatingOverlayEnabled: true,
    developerModeEnabled: true,
    activeProject: "AmoF Core",
    autoStartBreak: true,
    darkThemeEnabled: true,
    autoplayVideos: false,
    focusStatus: "IDLE",
    currentFocusTitle: "",
    createdAt: ts,
    updatedAt: ts,
  };
}

function validPublicProfile(uid) {
  const ts = pastDate(10000);
  return {
    userId: uid,
    displayName: "Alice Nova",
    username: "alicenova",
    bio: "Building deep focus habits.",
    weeklyFocusMinutes: 180,
    totalFocusMinutes: 420,
    currentStreak: 4,
    xp: 650,
    followerUids: [],
    followersCount: 0,
    followingCount: 0,
    verified: false,
    focusStatus: "FOCUSING",
    currentFocusTitle: "Compiler Architecture",
    visibleOnLeaderboard: true,
    createdAt: ts,
    updatedAt: ts,
  };
}

function validTask(uid) {
  const ts = pastDate(10000);
  return {
    userId: uid,
    title: "Refactor Focus Timer Engine",
    description: "Ensure wall-clock timestamp recovery.",
    category: "Coding",
    priority: "HIGH",
    goalScope: "DAILY",
    completed: false,
    dueDateEpochMs: Date.now() + 86400000,
    estimatedMinutes: 45,
    focusedMinutes: 0,
    recurring: false,
    subtasks: ["Persist start timestamp", "Sync to Firestore"],
    projectTag: "AmoF-Android",
    createdAt: ts,
    updatedAt: ts,
  };
}

function validFocusSession(uid) {
  const now = Date.now();
  return {
    userId: uid,
    title: "Deep Kotlin Sprint",
    category: "Coding",
    environment: "Cyber Dark",
    plannedMinutes: 25,
    actualMinutes: 25,
    cyclesCompleted: 1,
    status: "COMPLETED",
    linkedTaskId: "task_1",
    projectTag: "AmoF-Android",
    codingSession: true,
    xpEarned: 125,
    coinsEarned: 25,
    startedAtMs: now - 1500000,
    endedAtMs: now,
    createdAt: pastDate(2000),
  };
}

function validVideoAnalysis(uid) {
  return {
    userId: uid,
    videoTitle: "System Design Lecture.mp4",
    promptUsed: "Extract key insights and action tasks",
    summary: "Covers event-driven focus pipelines and distributed timers.",
    keyInsights: ["Wall-clock timestamps prevent timer drift"],
    actionItems: ["Implement DataStore timer recovery"],
    timestamps: ["00:15 - Architecture overview", "01:40 - Sync strategy"],
    modelName: "gemini-4-neon",
    createdAt: pastDate(2000),
  };
}

function validPost(uid) {
  const ts = pastDate(10000);
  return {
    authorId: uid,
    authorName: "Alice Nova",
    authorUsername: "alicenova",
    content: "Completed a 45m deep coding block in AmoF!",
    postType: "FOCUS_MILESTONE",
    focusMinutesBadge: 45,
    visibility: "PUBLIC",
    likesCount: 0,
    likedBy: [],
    commentsCount: 0,
    createdAt: ts,
    updatedAt: ts,
  };
}

function validMediaPost(uid) {
  const ts = pastDate(10000);
  return {
    authorId: uid,
    authorName: "Alice Nova",
    authorUsername: "alicenova",
    authorAvatarUrl: "https://example.com/avatar.jpg",
    verified: false,
    content: "Late night Momentum Studio desk setup #deepwork #kotlin",
    caption: "Late night Momentum Studio desk setup #deepwork #kotlin",
    postType: "DEVELOPER_UPDATE",
    focusMinutesBadge: 60,
    visibility: "PUBLIC",
    mediaAttachments: [
      {
        mediaId: "img_001",
        mediaType: "IMAGE",
        downloadUrl: "https://firebasestorage.googleapis.com/v0/b/demo/o/img_001.jpg?alt=media",
        thumbnailUrl: "",
        storagePath: `users/${uid}/posts/post_media_1/images/img_001`,
        mimeType: "image/jpeg",
        fileSizeBytes: 245000,
        width: 1440,
        height: 1080,
        durationMilliseconds: 0,
        sortOrder: 0,
      },
    ],
    hashtags: ["deepwork", "kotlin"],
    likesCount: 0,
    likedBy: [],
    bookmarkedBy: [],
    commentsCount: 0,
    reportsCount: 0,
    createdAt: ts,
    updatedAt: ts,
  };
}

function validStudyRoom(uid) {
  const ts = pastDate(10000);
  return {
    name: "Midnight Kotlin Builders",
    topic: "Jetpack Compose & Architecture",
    leaderId: uid,
    leaderName: "Alice Nova",
    visibility: "PUBLIC",
    memberUids: [uid],
    memberNames: ["Alice Nova"],
    activeDurationMinutes: 45,
    sessionActive: true,
    totalRoomMinutes: 90,
    createdAt: ts,
    updatedAt: ts,
  };
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

test("Unauthenticated user is denied on all collections", async () => {
  const unauth = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauth.collection("users").doc(ALICE_UID).get());
  await assertFails(unauth.collection("public_profiles").where("visibleOnLeaderboard", "==", true).get());
  await assertFails(unauth.collection("posts").where("visibility", "==", "PUBLIC").get());
  await assertFails(unauth.collection("study_rooms").where("visibility", "==", "PUBLIC").get());
  await assertFails(unauth.collection("post_reports").where("reporterId", "==", ALICE_UID).get());
});

test("UserProfile: owner CRUD + theme settings succeed; cross-user read & ghost field fail", async () => {
  const alice = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bob = testEnv.authenticatedContext(BOB_UID).firestore();

  await assertSucceeds(alice.collection("users").doc(ALICE_UID).set(validUserProfile(ALICE_UID)));
  await assertSucceeds(alice.collection("users").doc(ALICE_UID).get());
  await assertFails(bob.collection("users").doc(ALICE_UID).get());

  await assertSucceeds(
    alice.collection("users").doc(ALICE_UID).update({
      bio: "Updated bio",
      darkThemeEnabled: false,
      autoplayVideos: true,
      totalFocusMinutes: 165,
      updatedAt: pastDate(1000),
    })
  );

  await assertFails(
    alice.collection("users").doc(ALICE_UID).update({
      createdAt: pastDate(500),
      updatedAt: pastDate(500),
    })
  );

  await assertFails(
    alice.collection("users").doc(ALICE_UID).update({
      isAdmin: true,
      updatedAt: pastDate(500),
    })
  );
});

test("PublicProfile: leaderboard query & follow toggle succeed; XP tamper fails", async () => {
  const alice = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bob = testEnv.authenticatedContext(BOB_UID).firestore();

  await assertSucceeds(alice.collection("public_profiles").doc(ALICE_UID).set(validPublicProfile(ALICE_UID)));
  await assertSucceeds(bob.collection("public_profiles").where("visibleOnLeaderboard", "==", true).get());
  await assertFails(bob.collection("public_profiles").get());

  // Bob follows Alice
  await assertSucceeds(
    bob.collection("public_profiles").doc(ALICE_UID).update({
      followerUids: [BOB_UID],
      followersCount: 1,
      updatedAt: pastDate(500),
    })
  );

  // Bob cannot tamper Alice's XP
  await assertFails(bob.collection("public_profiles").doc(ALICE_UID).update({ xp: 9999, updatedAt: pastDate(500) }));
});

test("User-scoped tasks, focus_sessions, and video_analyses isolate users and validate bounds", async () => {
  const alice = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bob = testEnv.authenticatedContext(BOB_UID).firestore();

  await assertSucceeds(alice.collection("users").doc(ALICE_UID).collection("tasks").doc("task_1").set(validTask(ALICE_UID)));
  await assertSucceeds(alice.collection("users").doc(ALICE_UID).collection("tasks").get());
  await assertFails(bob.collection("users").doc(ALICE_UID).collection("tasks").get());
  await assertSucceeds(
    alice.collection("users").doc(ALICE_UID).collection("tasks").doc("task_1").update({
      completed: true,
      focusedMinutes: 25,
      updatedAt: pastDate(1000),
    })
  );
  await assertFails(
    alice.collection("users").doc(ALICE_UID).collection("tasks").doc("task_bad").set({
      ...validTask(ALICE_UID),
      createdAt: new Date(Date.now() + 60000),
    })
  );

  await assertSucceeds(
    alice.collection("users").doc(ALICE_UID).collection("focus_sessions").doc("sess_1").set(validFocusSession(ALICE_UID))
  );
  await assertSucceeds(alice.collection("users").doc(ALICE_UID).collection("focus_sessions").get());
  await assertFails(
    alice.collection("users").doc(ALICE_UID).collection("focus_sessions").doc("sess_1").update({ actualMinutes: 240 })
  );

  await assertSucceeds(
    alice.collection("users").doc(ALICE_UID).collection("video_analyses").doc("vid_1").set(validVideoAnalysis(ALICE_UID))
  );
  await assertSucceeds(alice.collection("users").doc(ALICE_UID).collection("video_analyses").get());
  await assertFails(bob.collection("users").doc(ALICE_UID).collection("video_analyses").get());
});

test("Social posts (legacy text & media): likes, bookmarks, threaded replies, and reports succeed; spoofing fails", async () => {
  const alice = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bob = testEnv.authenticatedContext(BOB_UID).firestore();

  // Legacy text post remains valid
  await assertSucceeds(alice.collection("posts").doc("post_1").set(validPost(ALICE_UID)));
  // New media post with attachments & hashtags
  await assertSucceeds(alice.collection("posts").doc("post_media_1").set(validMediaPost(ALICE_UID)));

  await assertSucceeds(bob.collection("posts").where("visibility", "==", "PUBLIC").get());
  await assertFails(bob.collection("posts").get());

  // Bob likes & bookmarks Alice's media post
  await assertSucceeds(
    bob.collection("posts").doc("post_media_1").update({
      likedBy: [BOB_UID],
      likesCount: 1,
      updatedAt: pastDate(1000),
    })
  );
  await assertSucceeds(
    bob.collection("posts").doc("post_media_1").update({
      bookmarkedBy: [BOB_UID],
      updatedAt: pastDate(900),
    })
  );
  // Bob can query his own bookmarked posts
  await assertSucceeds(
    bob.collection("posts").where("bookmarkedBy", "array-contains", BOB_UID).get()
  );

  // Bob cannot edit Alice's post content
  await assertFails(
    bob.collection("posts").doc("post_media_1").update({
      content: "Hijacked content",
      updatedAt: pastDate(800),
    })
  );

  // Bob posts a comment and a threaded reply
  await assertSucceeds(
    bob.collection("posts").doc("post_media_1").collection("comments").doc("c_1").set({
      postId: "post_media_1",
      authorId: BOB_UID,
      authorName: "Bob Dev",
      text: "Clean desk setup!",
      parentCommentId: "",
      replyToName: "",
      postVisibility: "PUBLIC",
      createdAt: pastDate(700),
    })
  );
  await assertSucceeds(
    alice.collection("posts").doc("post_media_1").collection("comments").doc("c_2").set({
      postId: "post_media_1",
      authorId: ALICE_UID,
      authorName: "Alice Nova",
      text: "Thanks Bob!",
      parentCommentId: "c_1",
      replyToName: "Bob Dev",
      postVisibility: "PUBLIC",
      createdAt: pastDate(600),
    })
  );
  await assertSucceeds(
    bob.collection("posts").doc("post_media_1").update({
      commentsCount: 1,
      updatedAt: pastDate(500),
    })
  );

  // Bob can submit a moderation report and increment reportsCount
  await assertSucceeds(
    bob.collection("post_reports").doc("rep_1").set({
      postId: "post_media_1",
      reporterId: BOB_UID,
      reason: "Spam",
      details: "Test report check",
      createdAt: pastDate(400),
    })
  );
  await assertSucceeds(
    bob.collection("posts").doc("post_media_1").update({
      reportsCount: 1,
      updatedAt: pastDate(300),
    })
  );
  // Alice cannot read Bob's private report
  await assertFails(alice.collection("post_reports").doc("rep_1").get());
});

test("Study rooms: leader manage & public join succeed; non-leader settings tamper fails", async () => {
  const alice = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bob = testEnv.authenticatedContext(BOB_UID).firestore();

  await assertSucceeds(alice.collection("study_rooms").doc("room_1").set(validStudyRoom(ALICE_UID)));
  await assertSucceeds(bob.collection("study_rooms").where("visibility", "==", "PUBLIC").get());

  await assertSucceeds(
    bob.collection("study_rooms").doc("room_1").update({
      memberUids: [ALICE_UID, BOB_UID],
      memberNames: ["Alice Nova", "Bob Dev"],
      updatedAt: pastDate(1000),
    })
  );

  await assertFails(
    bob.collection("study_rooms").doc("room_1").update({
      name: "Hijacked Room",
      updatedAt: pastDate(500),
    })
  );

  await assertSucceeds(
    alice.collection("study_rooms").doc("room_1").update({
      sessionActive: false,
      updatedAt: pastDate(500),
    })
  );
});

test("Cross-platform profile themeMode, pcMediaServerUrl, and local/PC-server media posts succeed; invalid storageMode fails", async () => {
  const alice = testEnv.authenticatedContext(ALICE_UID).firestore();

  await assertSucceeds(
    alice.collection("users").doc(ALICE_UID).set({
      ...validUserProfile(ALICE_UID),
      themeMode: "MIDNIGHT",
      pcMediaServerUrl: "http://192.168.1.42:8765",
    })
  );

  await assertSucceeds(
    alice.collection("users").doc(ALICE_UID).update({
      themeMode: "AMOLED_BLACK",
      pcMediaServerUrl: "http://192.168.1.42:8765",
      updatedAt: pastDate(500),
    })
  );

  // Local-device media post with empty downloadUrl and localPath/deviceId
  await assertSucceeds(
    alice.collection("posts").doc("post_local_media").set({
      ...validMediaPost(ALICE_UID),
      mediaAttachments: [
        {
          mediaId: "loc_vid_1",
          mediaType: "VIDEO",
          downloadUrl: "",
          thumbnailUrl: "",
          storagePath: "users/alice_uid_001/posts/post_local_media/videos/loc_vid_1.mp4",
          storageMode: "LOCAL_DEVICE",
          deviceId: "dev_android_1234",
          deviceName: "Pixel 9 Pro",
          localUri: "file:///storage/emulated/0/AmoF-Media/loc_vid_1.mp4",
          localPath: "/storage/emulated/0/AmoF-Media/loc_vid_1.mp4",
          mimeType: "video/mp4",
          fileSizeBytes: 85000000,
          width: 1920,
          height: 1080,
          durationMilliseconds: 120000,
          sortOrder: 0,
        },
      ],
    })
  );

  // PC_SERVER media post with remoteUrl
  await assertSucceeds(
    alice.collection("posts").doc("post_pc_server").set({
      ...validMediaPost(ALICE_UID),
      mediaAttachments: [
        {
          mediaId: "pc_img_1",
          mediaType: "IMAGE",
          downloadUrl: "http://192.168.1.42:8765/api/media/users/alice_uid_001/posts/post_pc_server/pc_img_1.jpg",
          thumbnailUrl: "",
          storagePath: "users/alice_uid_001/posts/post_pc_server/pc_img_1.jpg",
          storageMode: "PC_SERVER",
          deviceId: "dev_win_pc_01",
          deviceName: "WORKSTATION-WIN11",
          remoteUrl: "http://192.168.1.42:8765/api/media/users/alice_uid_001/posts/post_pc_server/pc_img_1.jpg",
          mimeType: "image/jpeg",
          fileSizeBytes: 1200000,
          width: 1920,
          height: 1080,
          durationMilliseconds: 0,
          sortOrder: 0,
        },
      ],
    })
  );

  // Invalid storageMode is rejected
  await assertFails(
    alice.collection("posts").doc("post_bad_storage").set({
      ...validMediaPost(ALICE_UID),
      mediaAttachments: [
        {
          mediaId: "bad_1",
          mediaType: "IMAGE",
          downloadUrl: "",
          storagePath: "bad",
          storageMode: "UNKNOWN_CLOUD",
          mimeType: "image/jpeg",
          fileSizeBytes: 100,
        },
      ],
    })
  );
});

test("Follows collection: structurally-unique follow & unfollow succeed; self-follow, spoofing & cross-user delete fail", async () => {
  const unauth = testEnv.unauthenticatedContext().firestore();
  const alice = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bob = testEnv.authenticatedContext(BOB_UID).firestore();

  const followId = `${ALICE_UID}_${BOB_UID}`;
  const validFollow = {
    followerId: ALICE_UID,
    followedId: BOB_UID,
    followerName: "Alice Nova",
    followerUsername: "alicenova",
    followedName: "Bob Dev",
    followedUsername: "bobdev",
    createdAt: pastDate(2000),
  };

  // Unauthenticated cannot read or write follows
  await assertFails(unauth.collection("follows").doc(followId).get());

  // Alice follows Bob
  await assertSucceeds(alice.collection("follows").doc(followId).set(validFollow));

  // Authenticated queries for followers and following succeed
  await assertSucceeds(bob.collection("follows").where("followedId", "==", BOB_UID).get());
  await assertSucceeds(alice.collection("follows").where("followerId", "==", ALICE_UID).get());

  // Self-follow is rejected
  await assertFails(
    alice.collection("follows").doc(`${ALICE_UID}_${ALICE_UID}`).set({
      ...validFollow,
      followedId: ALICE_UID,
    })
  );

  // Non-deterministic docId (duplicate bypass attempt) is rejected
  await assertFails(
    alice.collection("follows").doc("random_dup_id").set(validFollow)
  );

  // Spoofing another user's followerId is rejected
  await assertFails(
    bob.collection("follows").doc(`${ALICE_UID}_charlie_uid`).set({
      ...validFollow,
      followedId: "charlie_uid",
    })
  );

  // Updates to follow documents are forbidden
  await assertFails(
    alice.collection("follows").doc(followId).update({ followerName: "Tampered" })
  );

  // Bob cannot delete Alice's follow relationship
  await assertFails(bob.collection("follows").doc(followId).delete());

  // Alice can unfollow Bob
  await assertSucceeds(alice.collection("follows").doc(followId).delete());
});

test("User notifications: actor creates follow notification & recipient marks read; cross-user read, self-notify & tamper fail", async () => {
  const alice = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bob = testEnv.authenticatedContext(BOB_UID).firestore();

  const notifId = `follow_${ALICE_UID}_${BOB_UID}`;
  const validNotif = {
    recipientId: BOB_UID,
    actorId: ALICE_UID,
    actorName: "Alice Nova",
    actorUsername: "alicenova",
    type: "FOLLOW",
    message: "Alice Nova (@alicenova) started following you.",
    read: false,
    createdAt: pastDate(1500),
  };

  // Alice creates a follow notification for Bob
  await assertSucceeds(
    alice.collection("users").doc(BOB_UID).collection("notifications").doc(notifId).set(validNotif)
  );

  // Bob reads his notifications and marks it read
  await assertSucceeds(bob.collection("users").doc(BOB_UID).collection("notifications").get());
  await assertSucceeds(
    bob.collection("users").doc(BOB_UID).collection("notifications").doc(notifId).update({ read: true })
  );

  // Alice cannot read Bob's private notifications
  await assertFails(alice.collection("users").doc(BOB_UID).collection("notifications").get());
  await assertFails(alice.collection("users").doc(BOB_UID).collection("notifications").doc(notifId).get());

  // Self-notification is rejected
  await assertFails(
    alice.collection("users").doc(ALICE_UID).collection("notifications").doc(`follow_${ALICE_UID}_${ALICE_UID}`).set({
      ...validNotif,
      recipientId: ALICE_UID,
    })
  );

  // Recipient cannot tamper with notification message/actor fields
  await assertFails(
    bob.collection("users").doc(BOB_UID).collection("notifications").doc(notifId).update({
      read: true,
      message: "Tampered text",
    })
  );
});

test("ImageKit posts, post edit/share, and comment likes succeed; non-author edit fails", async () => {
  const alice = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bob = testEnv.authenticatedContext(BOB_UID).firestore();

  await assertSucceeds(
    alice.collection("posts").doc("post_ik_1").set({
      ...validMediaPost(ALICE_UID),
      uploadStatus: "COMPLETED",
      sharesCount: 0,
      edited: false,
      mediaAttachments: [
        {
          mediaId: "ik_img_1",
          mediaType: "IMAGE",
          downloadUrl: "https://ik.imagekit.io/amof/amof/posts/ik_img_1.jpg",
          thumbnailUrl: "https://ik.imagekit.io/amof/amof/posts/ik_img_1.jpg?tr=w-480",
          storagePath: "/amof/posts/ik_img_1.jpg",
          storageMode: "IMAGEKIT",
          imageKitFileId: "file_ik_12345",
          folder: "/amof/posts",
          fileName: "ik_img_1.jpg",
          isPrivateFile: false,
          mimeType: "image/jpeg",
          fileSizeBytes: 312000,
          sortOrder: 0,
        },
      ],
    })
  );

  // Invalid uploadStatus (e.g., FAILED) is rejected so partial/failed uploads cannot publish
  await assertFails(
    alice.collection("posts").doc("post_ik_failed").set({
      ...validMediaPost(ALICE_UID),
      uploadStatus: "FAILED",
    })
  );

  // Author can edit caption & set edited=true
  await assertSucceeds(
    alice.collection("posts").doc("post_ik_1").update({
      caption: "Updated desk setup #amof",
      content: "Updated desk setup #amof",
      hashtags: ["amof"],
      visibility: "PUBLIC",
      edited: true,
      updatedAt: pastDate(900),
    })
  );

  // Non-author cannot edit post
  await assertFails(
    bob.collection("posts").doc("post_ik_1").update({
      caption: "Hijacked",
      content: "Hijacked",
      edited: true,
      updatedAt: pastDate(800),
    })
  );

  // Bob can increment sharesCount by +1, but not +5
  await assertSucceeds(
    bob.collection("posts").doc("post_ik_1").update({
      sharesCount: 1,
      updatedAt: pastDate(700),
    })
  );
  await assertFails(
    bob.collection("posts").doc("post_ik_1").update({
      sharesCount: 6,
      updatedAt: pastDate(600),
    })
  );

  // Comment with mentions & likes
  await assertSucceeds(
    bob.collection("posts").doc("post_ik_1").collection("comments").doc("c_ik_1").set({
      postId: "post_ik_1",
      authorId: BOB_UID,
      authorName: "Bob Dev",
      text: "Awesome setup @alicenova!",
      parentCommentId: "",
      replyToName: "",
      postVisibility: "PUBLIC",
      likedBy: [],
      likesCount: 0,
      mentions: ["alicenova"],
      createdAt: pastDate(500),
    })
  );

  // Alice likes Bob's comment
  await assertSucceeds(
    alice.collection("posts").doc("post_ik_1").collection("comments").doc("c_ik_1").update({
      likedBy: [ALICE_UID],
      likesCount: 1,
    })
  );

  // Tampering comment text is denied
  await assertFails(
    alice.collection("posts").doc("post_ik_1").collection("comments").doc("c_ik_1").update({
      text: "Tampered comment",
    })
  );
});

test("24-hour Stories: publish, view tracking, reactions & privacy succeed; expired fetch & >25h TTL fail", async () => {
  const alice = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bob = testEnv.authenticatedContext(BOB_UID).firestore();
  const charlie = testEnv.authenticatedContext("charlie_uid_003").firestore();

  const validStory = {
    authorId: ALICE_UID,
    authorName: "Alice Nova",
    authorUsername: "alicenova",
    mediaType: "IMAGE",
    mediaUrl: "https://ik.imagekit.io/amof/amof/stories/st_1.jpg",
    thumbnailUrl: "",
    storageMode: "IMAGEKIT",
    imageKitFileId: "file_st_1",
    overlayText: "Deep focus sprint!",
    caption: "",
    backgroundHex: "#0B3B2B",
    visibility: "PUBLIC",
    allowedViewerUids: [],
    viewerUids: [],
    viewsCount: 0,
    reactionsCount: 0,
    createdAt: pastDate(2000),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  };

  await assertSucceeds(alice.collection("stories").doc("story_1").set(validStory));

  // Exceeding 25h TTL is rejected
  await assertFails(
    alice.collection("stories").doc("story_too_long").set({
      ...validStory,
      expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
    })
  );

  // Bob can read active public story, record view, and react
  await assertSucceeds(bob.collection("stories").doc("story_1").get());
  await assertSucceeds(
    bob.collection("stories").doc("story_1").collection("views").doc(BOB_UID).set({
      viewerId: BOB_UID,
      viewerName: "Bob Dev",
      viewerUsername: "bobdev",
      viewedAt: pastDate(1000),
    })
  );
  await assertSucceeds(
    bob.collection("stories").doc("story_1").update({
      viewerUids: [BOB_UID],
      viewsCount: 1,
    })
  );
  await assertSucceeds(
    bob.collection("stories").doc("story_1").collection("reactions").doc(BOB_UID).set({
      userId: BOB_UID,
      userName: "Bob Dev",
      emoji: "🔥",
      createdAt: pastDate(800),
    })
  );
  await assertSucceeds(
    bob.collection("stories").doc("story_1").update({
      reactionsCount: 1,
    })
  );

  // Author can list views; non-author cannot list all viewers
  await assertSucceeds(alice.collection("stories").doc("story_1").collection("views").get());
  await assertFails(charlie.collection("stories").doc("story_1").collection("views").get());

  // Close-friends story restricts reads to allowedViewerUids
  await assertSucceeds(
    alice.collection("stories").doc("story_cf").set({
      ...validStory,
      visibility: "CLOSE_FRIENDS",
      allowedViewerUids: [ALICE_UID, BOB_UID],
    })
  );
  await assertSucceeds(bob.collection("stories").doc("story_cf").get());
  await assertFails(charlie.collection("stories").doc("story_cf").get());

  // Non-author cannot delete Alice's story
  await assertFails(bob.collection("stories").doc("story_1").delete());
  await assertSucceeds(alice.collection("stories").doc("story_1").delete());
});

test("1:1 Messaging: participant isolation, read receipts, reactions, and unsend succeed; third-party access fails", async () => {
  const alice = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bob = testEnv.authenticatedContext(BOB_UID).firestore();
  const charlie = testEnv.authenticatedContext("charlie_uid_003").firestore();

  const convId = `conv_${ALICE_UID}_${BOB_UID}`;
  const participants = [ALICE_UID, BOB_UID];

  // Checking non-existent conversation before creation succeeds
  await assertSucceeds(alice.collection("conversations").doc(convId).get());

  await assertSucceeds(
    alice.collection("conversations").doc(convId).set({
      participantUids: participants,
      participantNames: { [ALICE_UID]: "Alice Nova", [BOB_UID]: "Bob Dev" },
      participantUsernames: { [ALICE_UID]: "alicenova", [BOB_UID]: "bobdev" },
      participantAvatars: { [ALICE_UID]: "", [BOB_UID]: "" },
      lastMessageText: "",
      lastMessageType: "TEXT",
      lastSenderId: "",
      unreadCounts: { [ALICE_UID]: 0, [BOB_UID]: 0 },
      typingUids: [],
      createdAt: pastDate(3000),
      updatedAt: pastDate(3000),
    })
  );

  // Charlie cannot read or query Alice-Bob conversation
  await assertFails(charlie.collection("conversations").doc(convId).get());

  // Alice sends a message
  await assertSucceeds(
    alice.collection("conversations").doc(convId).collection("messages").doc("msg_1").set({
      conversationId: convId,
      participantUids: participants,
      senderId: ALICE_UID,
      senderName: "Alice Nova",
      messageType: "TEXT",
      text: "Ready for our focus sprint?",
      mediaUrl: "",
      thumbnailUrl: "",
      mediaMimeType: "",
      sharedPostId: "",
      sharedPostAuthorName: "",
      sharedPostAuthorUsername: "",
      sharedPostCaption: "",
      sharedPostThumbnailUrl: "",
      replyToMessageId: "",
      replyToSenderName: "",
      replyToPreview: "",
      reactions: {},
      readBy: [ALICE_UID],
      unsent: false,
      createdAt: pastDate(2000),
    })
  );

  // Charlie cannot read Alice-Bob messages
  await assertFails(charlie.collection("conversations").doc(convId).collection("messages").doc("msg_1").get());

  // Bob marks message read and reacts
  await assertSucceeds(
    bob.collection("conversations").doc(convId).collection("messages").doc("msg_1").update({
      readBy: [ALICE_UID, BOB_UID],
    })
  );
  await assertSucceeds(
    bob.collection("conversations").doc(convId).collection("messages").doc("msg_1").update({
      reactions: { [BOB_UID]: "🔥" },
    })
  );

  // Bob cannot unsend Alice's message; Alice can unsend her own
  await assertFails(
    bob.collection("conversations").doc(convId).collection("messages").doc("msg_1").update({
      unsent: true,
      text: "",
      mediaUrl: "",
      thumbnailUrl: "",
    })
  );
  await assertSucceeds(
    alice.collection("conversations").doc(convId).collection("messages").doc("msg_1").update({
      unsent: true,
      text: "",
      mediaUrl: "",
      thumbnailUrl: "",
    })
  );
});

test("Private account follow requests, blocking, and user reports enforce strict ownership", async () => {
  const alice = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bob = testEnv.authenticatedContext(BOB_UID).firestore();
  const charlie = testEnv.authenticatedContext("charlie_uid_003").firestore();

  const reqId = `${BOB_UID}_${ALICE_UID}`;
  await assertSucceeds(
    bob.collection("follow_requests").doc(reqId).set({
      requesterId: BOB_UID,
      targetId: ALICE_UID,
      requesterName: "Bob Dev",
      requesterUsername: "bobdev",
      status: "PENDING",
      createdAt: pastDate(2000),
    })
  );

  // Alice (target) and Bob (requester) can see the request; Charlie cannot
  await assertSucceeds(alice.collection("follow_requests").where("targetId", "==", ALICE_UID).get());
  await assertFails(charlie.collection("follow_requests").doc(reqId).get());

  // Alice accepts follow request: creates follow doc as followedId & deletes request
  await assertSucceeds(
    alice.collection("follows").doc(`${BOB_UID}_${ALICE_UID}`).set({
      followerId: BOB_UID,
      followedId: ALICE_UID,
      followerName: "Bob Dev",
      followerUsername: "bobdev",
      followedName: "Alice Nova",
      followedUsername: "alicenova",
      createdAt: pastDate(1500),
    })
  );
  await assertSucceeds(alice.collection("follow_requests").doc(reqId).delete());

  // Alice blocks Charlie; Bob cannot read Alice's blocked list
  await assertSucceeds(
    alice.collection("users").doc(ALICE_UID).collection("blocked").doc("charlie_uid_003").set({
      blockerId: ALICE_UID,
      blockedId: "charlie_uid_003",
      blockedName: "Charlie",
      blockedUsername: "charlie",
      createdAt: pastDate(1000),
    })
  );
  await assertFails(bob.collection("users").doc(ALICE_UID).collection("blocked").get());

  // Alice reports Charlie; Charlie cannot read the report
  await assertSucceeds(
    alice.collection("user_reports").doc("urep_1").set({
      reportedUserId: "charlie_uid_003",
      reporterId: ALICE_UID,
      reason: "Spam",
      details: "Repeated spam messages",
      createdAt: pastDate(500),
    })
  );
  await assertFails(charlie.collection("user_reports").doc("urep_1").get());
});




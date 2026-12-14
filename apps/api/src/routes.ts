import { addRoute } from "@ohrapif/framework";

addRoute("UserController", { method: "POST",  path: "/register",          name: "user_register",   action: "register" });
addRoute("UserController", { method: "POST",  path: "/login",             name: "user_login",      action: "login" });
addRoute("UserController", { method: "GET",   path: "/me",                name: "user_me",         action: "me" });
addRoute("UserController", { method: "PATCH", path: "/me",                name: "user_me_update",  action: "updateMe" });
addRoute("UserController", { method: "POST",  path: "/me/avatar",         name: "user_me_avatar",  action: "uploadAvatar" });
addRoute("UserController", { method: "POST",  path: "/logout",            name: "user_logout",     action: "logout" });
addRoute("UserController", { method: "GET",   path: "/users",             name: "user_index",      action: "index" });
addRoute("UserController", { method: "GET",   path: "/users/{id}",        name: "user_show",       action: "show" });

addRoute("JourneyControllerV1", { method: "GET",    path: "/v1/journeys",                  name: "v1_journeys_index",   action: "index" });
addRoute("JourneyControllerV1", { method: "POST",   path: "/v1/journeys",                  name: "v1_journeys_store",   action: "store" });
addRoute("JourneyControllerV1", { method: "GET",    path: "/v1/journeys/{id}",             name: "v1_journeys_show",    action: "show" });
addRoute("JourneyControllerV1", { method: "PATCH",  path: "/v1/journeys/{id}",             name: "v1_journeys_update",  action: "update" });
addRoute("JourneyControllerV1", { method: "DELETE", path: "/v1/journeys/{id}",             name: "v1_journeys_destroy", action: "destroy" });
addRoute("JourneyControllerV1", { method: "POST",   path: "/v1/journeys/{id}/cover",       name: "v1_journeys_cover",   action: "uploadCover" });

addRoute("StepController", { method: "POST",   path: "/v1/journeys/{journeyId}/steps",                      name: "v1_steps_store",  action: "store" });
addRoute("StepController", { method: "PATCH",  path: "/v1/journeys/{journeyId}/steps/{stepId}",             name: "v1_steps_update", action: "update" });
addRoute("StepController", { method: "PATCH",  path: "/v1/journeys/{journeyId}/steps/{stepId}/position",    name: "v1_steps_move",   action: "move" });
addRoute("StepController", { method: "DELETE", path: "/v1/journeys/{journeyId}/steps/{stepId}",             name: "v1_steps_destroy",action: "destroy" });
addRoute("StepController", { method: "POST",   path: "/v1/journeys/{journeyId}/steps/{stepId}/photo",       name: "v1_steps_photo",  action: "uploadPhoto" });

addRoute("CommentController", { method: "GET",    path: "/v1/journeys/{journeyId}/comments",             name: "v1_comments_index",   action: "index" });
addRoute("CommentController", { method: "POST",   path: "/v1/journeys/{journeyId}/comments",             name: "v1_comments_store",   action: "store" });
addRoute("CommentController", { method: "DELETE", path: "/v1/journeys/{journeyId}/comments/{commentId}",  name: "v1_comments_destroy", action: "destroy" });

addRoute("JourneyControllerV2", { method: "GET", path: "/v2/journeys",        name: "v2_journeys_index", action: "index" });
addRoute("JourneyControllerV2", { method: "GET", path: "/v2/journeys/{id}",   name: "v2_journeys_show",  action: "show" });

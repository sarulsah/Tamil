.class public Lcom/tamildub/app/FetchTask;
.super Ljava/lang/Object;
.source "FetchTask.java"

# interfaces
.implements Ljava/lang/Runnable;


.field public bridge:Lcom/tamildub/app/Bridge;

.field public url:Ljava/lang/String;

.field public b64:Z

.field public id:I


.method public constructor <init>(Lcom/tamildub/app/Bridge;Ljava/lang/String;ZI)V
    .locals 0

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    iput-object p1, p0, Lcom/tamildub/app/FetchTask;->bridge:Lcom/tamildub/app/Bridge;

    iput-object p2, p0, Lcom/tamildub/app/FetchTask;->url:Ljava/lang/String;

    iput-boolean p3, p0, Lcom/tamildub/app/FetchTask;->b64:Z

    iput p4, p0, Lcom/tamildub/app/FetchTask;->id:I

    return-void
.end method

.method public run()V
    .locals 4

    iget-object v0, p0, Lcom/tamildub/app/FetchTask;->bridge:Lcom/tamildub/app/Bridge;

    iget-object v1, p0, Lcom/tamildub/app/FetchTask;->url:Ljava/lang/String;

    iget-boolean v2, p0, Lcom/tamildub/app/FetchTask;->b64:Z

    invoke-virtual {v0, v1, v2}, Lcom/tamildub/app/Bridge;->fetch(Ljava/lang/String;Z)Ljava/lang/String;

    move-result-object v1

    invoke-static {v1}, Lorg/json/JSONObject;->quote(Ljava/lang/String;)Ljava/lang/String;

    move-result-object v1

    new-instance v2, Ljava/lang/StringBuilder;

    const-string v3, "window.__tdCb&&window.__tdCb("

    invoke-direct {v2, v3}, Ljava/lang/StringBuilder;-><init>(Ljava/lang/String;)V

    iget v3, p0, Lcom/tamildub/app/FetchTask;->id:I

    invoke-virtual {v2, v3}, Ljava/lang/StringBuilder;->append(I)Ljava/lang/StringBuilder;

    const-string v3, ","

    invoke-virtual {v2, v3}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    invoke-virtual {v2, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    const-string v3, ")"

    invoke-virtual {v2, v3}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    invoke-virtual {v2}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;

    move-result-object v2

    iget-object v0, v0, Lcom/tamildub/app/Bridge;->a:Lcom/tamildub/app/MainActivity;

    iget-object v0, v0, Lcom/tamildub/app/MainActivity;->web:Landroid/webkit/WebView;

    if-eqz v0, :done

    new-instance v3, Lcom/tamildub/app/JsCall;

    invoke-direct {v3, v0, v2}, Lcom/tamildub/app/JsCall;-><init>(Landroid/webkit/WebView;Ljava/lang/String;)V

    invoke-virtual {v0, v3}, Landroid/view/View;->post(Ljava/lang/Runnable;)Z

    :done
    return-void
.end method

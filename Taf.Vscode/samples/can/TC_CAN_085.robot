*** Settings ***
    Documentation        验证 gateway.dbc 中 CameraMsg.LaneDetected（车道线检测）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN CameraMsg.LaneDetected 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 CameraMsg.LaneDetected（车道线检测）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_085] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / CameraMsg (0x114)
    [Teardown]    Log    [TC_CAN_085] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.CameraMsg.LaneDetected
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.CameraMsg}    ${CAN.Gateway.CameraMsg.LaneDetected}    >= 0
    Log    CAN.Gateway.CameraMsg.LaneDetected 断言通过: >= 0

*** Keywords ***

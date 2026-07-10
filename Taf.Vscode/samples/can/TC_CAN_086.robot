*** Settings ***
    Documentation        验证 gateway.dbc 中 CameraMsg.LaneOffset（车道偏移）信号值 >= -200
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN CameraMsg.LaneOffset 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 CameraMsg.LaneOffset（车道偏移）信号值 >= -200
    [Setup]    Run Keywords    Log    [TC_CAN_086] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / CameraMsg (0x114)
    [Teardown]    Log    [TC_CAN_086] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.CameraMsg.LaneOffset
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.CameraMsg}    ${CAN.Gateway.CameraMsg.LaneOffset}    >= -200
    Log    CAN.Gateway.CameraMsg.LaneOffset 断言通过: >= -200

*** Keywords ***
